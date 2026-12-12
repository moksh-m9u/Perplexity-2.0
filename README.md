# Sift

**A web-search chat agent that remembers what matters in a conversation.**

Ask a question and Sift decides whether it needs the web. If it does, it searches, reads the top results and answers with the sources it used, streaming the answer to the browser as it is written. Instead of re-sending the whole chat history on every turn, it keeps a compact memory of the conversation: the entities, preferences and facts that came up.

| | |
|---|---|
| Live app | https://sift-steel.vercel.app |
| API | https://sift-server.onrender.com (`/health`, `/docs`) |
| Docker image | `docker pull mokshm9u/sift-server` |

> The API runs on Render's free tier, which sleeps when idle: the first message after a quiet spell can take about a minute while it wakes up.

<p align="left">
  <img src="https://img.shields.io/badge/Python-3.11-3776AB?style=flat-square&logo=python&logoColor=white">
  <img src="https://img.shields.io/badge/LangGraph-1C3C3C?style=flat-square&logo=langchain&logoColor=white">
  <img src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white">
  <img src="https://img.shields.io/badge/pgvector-336791?style=flat-square&logo=postgresql&logoColor=white">
  <img src="https://img.shields.io/badge/Groq-F55036?style=flat-square">
  <img src="https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white">
</p>

## What it does

- **Searches only when needed.** The model is given a web-search tool (Tavily) and decides for itself whether a question needs it. A general question like "What is a transformer?" can be answered directly, while "What did Nvidia announce this week?" needs a search.
- **Shows its work while it runs.** The browser sees the search query as it starts, the URLs that came back, and then the answer token by token.
- **Keeps a compact memory instead of the full transcript.** After each model step a second LLM call extracts entities, preferences, tasks and facts. These are kept as structured session state, and the most useful facts are stored in a vector database and retrieved when relevant.
- **Keeps search results small.** Each result is trimmed to its title, URL and a 500-character snippet before it reaches the model, so a few searches don't flood the context window.

## Architecture

```mermaid
flowchart LR
    UI["Next.js chat UI"] -- "GET /chat_stream (SSE)" --> API["FastAPI"]
    API --> G

    subgraph G["LangGraph agent"]
        direction TB
        M["model node<br/>LLM with search tool bound"] -- "tool call?" --> R{"tools_router"}
        R -- "yes" --> T["tool_node<br/>capped Tavily search"]
        T --> M
        R -- "no" --> E(["end"])
    end

    M <-- "read and update" --> EM[("Entity memory<br/>per conversation, in process")]
    M <-- "store facts / retrieve top 5" --> LT[("Postgres + pgvector<br/>fact memory, MiniLM embeddings")]
    T --> TV["Tavily web search"]
```

### One turn, step by step

1. The browser opens a server-sent-events (SSE) stream to `GET /chat_stream/{message}`, passing `checkpoint_id` to continue a conversation. A new conversation gets an id in the first event.
2. **model node** builds the prompt from:
   - the new message,
   - the conversation's **entity state** (preferences, projects, technologies, constraints, tasks, facts), as a system message,
   - up to 5 **facts retrieved from Postgres (pgvector)** for this conversation, most similar to the question first (capped at 1,500 characters).
3. The LLM (`openai/gpt-oss-120b` on Groq) either answers or calls `tavily_search_results_json`.
4. **tools_router** sends tool calls to **tool_node**, which runs the search, trims the results and hands them back to the model. This loop repeats until the model answers without a tool call.
5. After every model step, an extraction call turns the latest messages into JSON. New items are merged into the entity state, and up to 3 facts longer than 10 characters are embedded and saved to Postgres.
6. FastAPI converts LangGraph's event stream into SSE events for the UI.

### Why memory instead of chat history

The graph runs without a checkpointer: each request carries only the new message. Continuity comes from the two memories:

| | Entity memory | Fact memory |
|---|---|---|
| What | Structured state: preferences, projects, technologies, constraints, tasks, facts | Individual facts as text |
| Where | Python dict in the server process | Postgres table with a pgvector column (cosine, 384-dim `all-MiniLM-L6-v2`) |
| How it's used | Always included, as a short summary | Retrieved by similarity to the current question, filtered by conversation id |
| Trade-off | Cheap and always present, but lost on restart | Survives restarts and scales to long conversations, but only recalls what the extractor chose to save |

The trade-off overall: prompts stay small however long the conversation gets, at the cost of an extra LLM call per model step and of losing exact wording from earlier turns.

## SSE events

| `type` | Payload | Meaning |
|---|---|---|
| `checkpoint` | `checkpoint_id` | Id of a new conversation; send it back to continue |
| `search_start` | `query` | The model decided to search |
| `search_results` | `urls` | URLs returned by the search |
| `content` | `content` | Next piece of the answer |
| `end` | | Stream finished |

`GET /config` returns the current model, search and memory settings.

## Deployment

```
Browser ──> Vercel (Next.js) ──SSE──> Render (FastAPI in Docker) ──> Groq, Tavily, Neon Postgres
```

- **Frontend** on Vercel. The backend address is set at build time with `NEXT_PUBLIC_API_URL`.
- **Backend** as a Docker image (`server/Dockerfile`, published as `mokshm9u/sift-server` for amd64 and arm64) running on Render.
  - `python:3.11-slim`, pinned dependencies, runs as a non-root user, listens on `$PORT`.
  - Embeddings run with **FastEmbed on ONNX Runtime instead of PyTorch**, which avoids pulling in PyTorch: the server uses under 300 MB of RAM at idle with the model loaded, inside Render's 512 MB free tier. The embedding model is downloaded at build time and loaded at startup, not on the first chat.
  - **One worker**, because entity memory and the rate limiter live in process memory.
- **Production settings** (environment variables on the server):

| Variable | Purpose |
|---|---|
| `GROQ_API_KEY`, `TAVILY_API_KEY` | LLM and search |
| `DATABASE_URL` | Postgres connection string for fact memory (Neon). The table `sift_memories` is created on startup. Optional: without it Sift runs with in-session memory only |
| `ALLOWED_ORIGINS` | Comma-separated origins allowed by CORS, e.g. the Vercel URL |
| `ALLOWED_ORIGIN_REGEX` | Optional, e.g. to allow Vercel preview deployments |
| `RATE_LIMIT_REQUESTS`, `RATE_LIMIT_WINDOW_SECONDS` | Per-IP limit, default 10 messages a minute |
| `MAX_MESSAGE_CHARS` | Longest accepted message, default 2,000 |

- **Abuse protection.** The API spends Groq and Tavily credits, so it limits requests per IP and message length. Because `EventSource` can't read error responses, both limits (and any failure while answering) come back as a normal chat message the UI can show.
- **Streaming.** Responses send `Cache-Control: no-cache` and `X-Accel-Buffering: no` so proxies pass tokens through as they arrive. `GET /health` is used by the platform's health check.

**Run the published image:**

```bash
docker run -p 8000:8000 --env-file .env -e ALLOWED_ORIGINS=http://localhost:3000 mokshm9u/sift-server
```

## Running it locally

**Requirements:** Python 3.10+, Node.js 18+, and API keys for Groq and Tavily, plus a Postgres database with the `pgvector` extension (Neon's free tier works).

```bash
git clone https://github.com/moksh-m9u/Perplexity-2.0.git
cd Perplexity-2.0
pip install -r requirements.txt
```

Create `.env` in the repository root:

```env
GROQ_API_KEY=...
TAVILY_API_KEY=...
DATABASE_URL=postgresql://user:password@host/dbname?sslmode=require
```

Start the backend, then the frontend in a second terminal:

```bash
cd server && uvicorn app:app --reload --port 8000
```

```bash
cd client && npm install && npm run dev
```

Open http://localhost:3000. The frontend uses `NEXT_PUBLIC_API_URL` if set, otherwise `http://127.0.0.1:8000`.

## Configuration

Everything is in [`server/config.py`](server/config.py):

| Setting | Default | Effect |
|---|---|---|
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Chat model |
| `ENTITY_EXTRACTION_MODEL` | `openai/gpt-oss-120b` | Model for memory extraction (temperature 0) |
| `LLM_TEMPERATURE` | `0.7` | Chat model temperature |
| `MAX_SEARCH_RESULTS` | `15` | Results per search |
| `MAX_SEARCH_CALLS_PER_TURN` | `3` | Searches allowed per user message |
| `SEARCH_SNIPPET_MAX_CHARS` | `500` | Snippet length kept per result |
| `MEMORY_RETRIEVAL_K` | `5` | Facts retrieved per question |
| `MEMORY_CONTEXT_MAX_CHARS` | `1500` | Budget for retrieved facts in the prompt |
| `MAX_FACTS_PER_TURN` | `3` | Facts saved per step |
| `ENABLE_ENTITY_MEMORY`, `ENABLE_LONG_TERM_MEMORY` | `True` | Switch each memory off |

## Project structure

```
server/
├── app.py              LangGraph agent, FastAPI app, SSE streaming, rate limit
├── config.py           All settings
├── Dockerfile          Production image
├── tests/              Regression tests for memory extraction
├── memory/
│   ├── entities.py     Entity extraction and per-conversation state
│   └── long_term.py    pgvector fact memory (store, retrieve, format)
└── tools/
    └── web_search.py   Tavily search with a call cap and result trimming
client/
└── src/
    ├── app/page.tsx    Chat page, EventSource handling
    └── components/     Header, InputBar, MessageArea (markdown and code highlighting)
```

## Known limitations

These are worth knowing before building on it:

- **Retrieval is an exact scan per conversation, not an approximate index.** That's right while a conversation holds a few dozen facts; a very large per-user store would need an HNSW index.
- **Continuity comes only from extracted memory.** There is no checkpointer, so the model never sees earlier messages verbatim, including its own answers: a follow-up like "tell me more about the second one" only works if extraction captured that detail. Keeping the last few turns in the prompt would fix this.
- **Fact memory is scoped to one conversation.** Retrieval filters by conversation id, so facts are not shared across conversations or users.
- **Entity memory and the rate limiter live in the server process.** They are lost on restart (including when the free tier sleeps), and the server must run as one worker.
- **The message travels in the URL** (`GET /chat_stream/{message}`), which limits its length and puts user text in server logs. A `POST` endpoint would be better.
- **Extraction runs on every model step**, adding one LLM call each time, and the stream does not end until it finishes. It also runs after web searches, so it can save facts about people or companies that appear in search results, not only facts about the user.
- **The entity summary shows the first items it stored, not the latest** (for example the first 5 facts), and entity state is never evicted while the server is running.
- **Retrieval uses only the latest message as the query**, with no rewriting, so a follow-up like "what about his education?" retrieves poorly.
- **No evaluation yet.** Answer quality, search decisions and memory recall are untested.

## Next steps

- Move entity state and rate limiting to Redis, so the server can scale past one worker, and switch to a `POST` streaming endpoint.
- Add an evaluation set: questions with and without the need for search, judged on whether the agent searched, citation accuracy and answer correctness.
- Add tests beyond the extraction regression tests, and a GitHub Actions workflow that builds and pushes the image.

## License

MIT
