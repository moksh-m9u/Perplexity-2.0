import sys
import os

# Add server directory to path for module imports
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Import centralized config first (loads .env)
from config import (
    GROQ_MODEL,
    LLM_TEMPERATURE,
    CORS_ORIGINS,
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
from fastapi import FastAPI, Query
from fastapi.responses import StreamingResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
import json
from uuid import uuid4

# Import memory and tools modules
from memory.entities import get_entity_context, update_entity_state, extract_entities
from memory.long_term import retrieve_memories, save_memory, format_memories_for_context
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
llm = ChatGroq(model=GROQ_MODEL, temperature=LLM_TEMPERATURE)
llm_with_tools = llm.bind_tools(tools=tools)


async def model(state: State, config: RunnableConfig):
    """
    Model node that calls the LLM with entity and long-term memory context.
    """
    thread_id = config.get("configurable", {}).get("thread_id", "default")
    
    # Reset search count at the start of each model invocation
    reset_search_count(thread_id)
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
        long_term_docs = retrieve_memories(
            query=query,
            metadata_filter={"thread_id": thread_id},
        )
        long_term_context = format_memories_for_context(long_term_docs)
    
    # 3. Prepend system messages with memory context
    system_messages = []
    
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
                            save_memory(
                                text=fact,
                                metadata={"thread_id": thread_id, "type": "fact"}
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

# FastAPI app
app = FastAPI(title="Agent Server", description="LangGraph Agent with Memory")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Type"],
)


@app.get("/config")
async def get_config():
    """Return current server configuration."""
    return JSONResponse(content=get_config_summary())


async def generate_chat_responses(message: str, checkpoint_id: Optional[str] = None):
    is_new_conversation = checkpoint_id is None

    if is_new_conversation:
        new_checkpoint_id = str(uuid4())
        config = {"configurable": {"thread_id": new_checkpoint_id}}

        events = graph.astream_events(
            {"messages": [HumanMessage(content=message)]},
            version="v2",
            config=config
        )

        yield f"data: {{\"type\": \"checkpoint\", \"checkpoint_id\": \"{new_checkpoint_id}\"}}\n\n"
    else:
        config = {"configurable": {"thread_id": checkpoint_id}}
        events = graph.astream_events(
            {"messages": [HumanMessage(content=message)]},
            version="v2",
            config=config
        )

    async for event in events:
        event_type = event["event"]

        if event_type == "on_chat_model_stream":
            chunk = event["data"]["chunk"]
            if isinstance(chunk, AIMessageChunk) and chunk.content:
                chunk_content = chunk.content
                safe_content = chunk_content.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n")
                yield f"data: {{\"type\": \"content\", \"content\": \"{safe_content}\"}}\n\n"

        elif event_type == "on_chat_model_end":
            tool_calls = event["data"]["output"].tool_calls if hasattr(event["data"]["output"], "tool_calls") else []
            search_calls = [call for call in tool_calls if call["name"] == "tavily_search_results_json"]

            if search_calls:
                search_query = search_calls[0]["args"].get("query", "")
                safe_query = search_query.replace('"', '\\"').replace("'", "\\'").replace("\n", "\\n")
                yield f"data: {{\"type\": \"search_start\", \"query\": \"{safe_query}\"}}\n\n"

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

            urls_json = json.dumps(urls)
            yield f"data: {{\"type\": \"search_results\", \"urls\": {urls_json}}}\n\n"

    yield f"data: {{\"type\": \"end\"}}\n\n"


@app.get("/chat_stream/{message}")
async def chat_stream(message: str, checkpoint_id: Optional[str] = Query(None)):
    return StreamingResponse(
        generate_chat_responses(message, checkpoint_id),
        media_type="text/event-stream"
    )
