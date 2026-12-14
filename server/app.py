import sys
import os

# Add server directory to path for module imports
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Import centralized config first (loads .env)
from config import (
    GROQ_MODEL,
    LLM_TEMPERATURE,
    LLM_MAX_TOKENS,
    LLM_REASONING_EFFORT,
    SYSTEM_PROMPT,
    CORS_ORIGINS,
    CORS_ORIGIN_REGEX,
    MAX_MESSAGE_CHARS,
    RATE_LIMIT_REQUESTS,
    RATE_LIMIT_WINDOW_SECONDS,
    ENABLE_ENTITY_MEMORY,
    ENABLE_LONG_TERM_MEMORY,
    MAX_FACTS_PER_TURN,
    MIN_FACT_LENGTH,
    MAX_MESSAGES_TO_LLM,
    get_config_summary,
)

from typing import TypedDict, Annotated, Optional
from langgraph.graph import add_messages, StateGraph, END
from langgraph.types import RunnableConfig
from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage, AIMessageChunk, ToolMessage, SystemMessage
from fastapi import FastAPI, Query, Request
from fastapi.responses import StreamingResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
import asyncio
from contextlib import asynccontextmanager
from collections import defaultdict, deque
import json
import time
from uuid import uuid4

# Import memory and tools modules
from memory.entities import get_entity_context, update_entity_state, extract_entities, EXTRACTION_TAG
from memory.long_term import retrieve_memories, save_memory, format_memories_for_context, warm_up
from tools.web_search import (
    capped_tavily_tool,
    reset_search_count,
    execute_capped_search,
)


class State(TypedDict):
    messages: Annotated[list, add_messages]


# Use the capped search tool
tools = [capped_tavily_tool]

# Initialize LLM with config values
llm = ChatGroq(model=GROQ_MODEL, temperature=LLM_TEMPERATURE, max_tokens=LLM_MAX_TOKENS, reasoning_effort=LLM_REASONING_EFFORT)
llm_with_tools = llm.bind_tools(tools=tools)


async def model(state: State, config: RunnableConfig):
    """
    Model node that calls the LLM with entity and long-term memory context.
    """
    thread_id = config.get("configurable", {}).get("thread_id", "default")
    
    # The search counter is reset once per user turn in generate_chat_responses,
    # not here: this node runs again after every search, which would reset the cap.
    capped_tavily_tool.set_thread_id(thread_id)
    
    # Limit message history to prevent context overflow
    # Entity memory captures older context, so we only need recent messages
    all_messages = list(state["messages"])
    messages = all_messages[-MAX_MESSAGES_TO_LLM:] if len(all_messages) > MAX_MESSAGES_TO_LLM else all_messages
    
    # 1. Get entity context (short-term session memory) - summarizes older messages
    entity_context = get_entity_context(thread_id) if ENABLE_ENTITY_MEMORY else ""
    
    # 2. Get long-term semantic memories
    query = ""
    for msg in reversed(messages):
        if isinstance(msg, HumanMessage):
            query = msg.content if isinstance(msg.content, str) else str(msg.content)
            break
    
    long_term_context = ""
    if query and ENABLE_LONG_TERM_MEMORY:
        # Blocking database and embedding calls run in a thread so one slow
        # request (e.g. Neon waking up) can't stall every other user's stream.
        long_term_docs = await asyncio.to_thread(
            retrieve_memories,
            query=query,
            metadata_filter={"thread_id": thread_id},
        )
        long_term_context = format_memories_for_context(long_term_docs)
    
    # 3. Prepend system messages with memory context
    system_messages = [SystemMessage(content=SYSTEM_PROMPT)]
    
    if long_term_context:
        system_messages.append(SystemMessage(
            content=f"Here are relevant long-term memories (facts, preferences, and prior decisions). Use only if relevant:\n\n{long_term_context}"
        ))
    
    if entity_context:
        system_messages.append(SystemMessage(
            content=f"Here is the current entity and preference state for this session:\n\n{entity_context}"
        ))
    
    full_messages = system_messages + messages
    
    # Invoke LLM
    result = await llm_with_tools.ainvoke(full_messages)
    
    # 4. Extract entities and save facts
    if ENABLE_ENTITY_MEMORY:
        try:
            extraction_messages = messages + [result]
            entities = await extract_entities(extraction_messages)
            if entities:
                update_entity_state(thread_id, entities)
                
                # Save important facts to long-term memory
                if ENABLE_LONG_TERM_MEMORY:
                    facts_to_save = entities.get("facts", [])
                    for fact in facts_to_save[:MAX_FACTS_PER_TURN]:
                        if fact and len(fact) > MIN_FACT_LENGTH:
                            await asyncio.to_thread(
                                save_memory,
                                text=fact,
                                metadata={"thread_id": thread_id, "type": "fact"},
                            )
        except Exception as e:
            print(f"[model] Entity extraction error: {e}")
    
    return {"messages": [result]}


async def tools_router(state: State):
    """Route to tool_node if there are tool calls, otherwise end."""
    last_message = state["messages"][-1]

    if hasattr(last_message, "tool_calls") and len(last_message.tool_calls) > 0:
        return "tool_node"
    else:
        return END


async def tool_node(state: State, config: RunnableConfig):
    """
    Custom tool node that handles tool calls from the LLM.
    """
    thread_id = config.get("configurable", {}).get("thread_id", "default")
    tool_calls = state["messages"][-1].tool_calls
    tool_messages = []
    
    for tool_call in tool_calls:
        tool_name = tool_call["name"]
        tool_args = tool_call["args"]
        tool_id = tool_call["id"]
        
        if tool_name == "tavily_search_results_json":
            query = tool_args.get("query", "")
            search_results = await execute_capped_search(query, thread_id)
            
            tool_message = ToolMessage(
                content=str(search_results) if not isinstance(search_results, str) else search_results,
                tool_call_id=tool_id,
                name=tool_name
            )
            tool_messages.append(tool_message)
    
    return {"messages": tool_messages}


# Build the graph
graph_builder = StateGraph(State)
graph_builder.add_node("model", model)
graph_builder.add_node("tool_node", tool_node)
graph_builder.set_entry_point("model")
graph_builder.add_conditional_edges("model", tools_router, {"tool_node": "tool_node", END: END})
graph_builder.add_edge("tool_node", "model")
graph = graph_builder.compile()  # No checkpointer - using entity memory instead

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load the embedding model and connect to Postgres before taking traffic.
    # If the database is unreachable, keep serving: long-term memory degrades to empty.
    try:
        warm_up()
    except Exception as e:
        print(f"[startup] Long-term memory warm-up failed: {e}")
    yield


# FastAPI app
app = FastAPI(title="Sift API", description="Web-search chat agent with memory", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_origin_regex=CORS_ORIGIN_REGEX,
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["*"],
)


# Simple in-process rate limiter (one worker, so one shared dict is enough)
_request_log: dict[str, deque] = defaultdict(deque)


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _allow_request(ip: str) -> bool:
    now = time.monotonic()
    log = _request_log[ip]
    while log and now - log[0] > RATE_LIMIT_WINDOW_SECONDS:
        log.popleft()
    if len(log) >= RATE_LIMIT_REQUESTS:
        return False
    log.append(now)
    return True


def _sse(payload: dict) -> str:
    return f"data: {json.dumps(payload)}\n\n"


async def _single_message_stream(text: str):
    """Send one message the client shows in the chat, then end the stream."""
    yield _sse({"type": "content", "content": text})
    yield _sse({"type": "end"})


SSE_HEADERS = {
    "Cache-Control": "no-cache",
    "X-Accel-Buffering": "no",  # stop proxies from buffering the stream
}


@app.get("/health")
async def health():
    return {"status": "ok", "version": os.getenv("APP_VERSION", "dev")}


@app.get("/config")
async def get_config():
    """Return current server configuration."""
    return JSONResponse(content=get_config_summary())


async def generate_chat_responses(message: str, checkpoint_id: Optional[str] = None):
    is_new_conversation = checkpoint_id is None
    thread_id = checkpoint_id or str(uuid4())
    reset_search_count(thread_id)  # search cap applies per user turn

    if is_new_conversation:
        new_checkpoint_id = thread_id
        config = {"configurable": {"thread_id": new_checkpoint_id}}

        events = graph.astream_events(
            {"messages": [HumanMessage(content=message)]},
            version="v2",
            config=config
        )

        yield _sse({"type": "checkpoint", "checkpoint_id": new_checkpoint_id})
    else:
        config = {"configurable": {"thread_id": checkpoint_id}}
        events = graph.astream_events(
            {"messages": [HumanMessage(content=message)]},
            version="v2",
            config=config
        )

    try:
        async for event in events:
            event_type = event["event"]

            # Memory extraction runs inside the graph: never show its output to the user
            if EXTRACTION_TAG in event.get("tags", []):
                continue

            if event_type == "on_chat_model_stream":
                chunk = event["data"]["chunk"]
                if isinstance(chunk, AIMessageChunk) and chunk.content:
                    yield _sse({"type": "content", "content": chunk.content})

            elif event_type == "on_chat_model_end":
                tool_calls = event["data"]["output"].tool_calls if hasattr(event["data"]["output"], "tool_calls") else []
                search_calls = [call for call in tool_calls if call["name"] == "tavily_search_results_json"]

                if search_calls:
                    search_query = search_calls[0]["args"].get("query", "")
                    yield _sse({"type": "search_start", "query": search_query})

            elif event_type == "on_tool_end" and event["name"] == "tavily_search_results_json":
                output = event["data"]["output"]
                urls = []
                try:
                    if isinstance(output, str):
                        parsed = json.loads(output)
                        if isinstance(parsed, list):
                            for item in parsed:
                                if isinstance(item, dict) and "url" in item:
                                    urls.append(item["url"])
                    elif isinstance(output, list):
                        for item in output:
                            if isinstance(item, dict) and "url" in item:
                                urls.append(item["url"])
                except json.JSONDecodeError:
                    pass

                yield _sse({"type": "search_results", "urls": urls})
    except Exception as e:
        print(f"[chat] Error while generating a response: {e!r}")
        yield _sse({"type": "content", "content": "\n\nSorry, something went wrong while answering. Please try again."})

    yield _sse({"type": "end"})


@app.get("/chat_stream/{message}")
async def chat_stream(request: Request, message: str, checkpoint_id: Optional[str] = Query(None)):
    # EventSource can't read error bodies, so limits are reported as a chat message.
    if len(message) > MAX_MESSAGE_CHARS:
        stream = _single_message_stream(
            f"Your message is too long ({len(message)} characters). The limit is {MAX_MESSAGE_CHARS}."
        )
    elif not _allow_request(_client_ip(request)):
        stream = _single_message_stream(
            "You're sending messages too quickly. Please wait a minute and try again."
        )
    else:
        stream = generate_chat_responses(message, checkpoint_id)
    return StreamingResponse(stream, media_type="text/event-stream", headers=SSE_HEADERS)
