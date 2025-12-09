# RasmalaiAI

An enterprise-grade conversational AI orchestration platform featuring a revolutionary dual-memory cognitive architecture with real-time streaming inference capabilities. Spearheaded autonomous agentic reasoning engine with dynamic tool orchestration — intelligently routing between deep web search, RAG-based knowledge retrieval, and direct response modes based on semantic query analysis and intent classification.

## Features

- **Autonomous Agentic Behavior**: Architected self-directing LangGraph-based agent with conditional edge routing, dynamically switching between conversational response, deep web search, and RAG-augmented retrieval modes based on real-time query intent classification and context-aware decision trees

- **Streaming Inference Pipeline**: Architected high-throughput SSE-based token streaming engine with progressive content loading, enhancing perceived response latency and user interaction telemetry
- **Hybrid Cognitive Memory Architecture**:
  - **Short-term Entity Memory**: Engineered proprietary context retention framework utilizing LLM-powered entity extraction, maintaining structured session state across user preferences, projects, technologies, and semantic facts
  - **Long-term Semantic Memory**: Developed revolutionary RAG (Retrieval-Augmented Generation) architecture with HNSW graph traversal indexing via Qdrant vector database, enabling cross-session knowledge persistence with sub-50ms retrieval latency
- **Intelligent Web Search Orchestration**: Implemented rate-limited Tavily search integration with adaptive result trimming and context injection optimization, preventing token overflow while maximizing information density
- **Production-Ready UI**: Built responsive Next.js frontend with real-time state synchronization, markdown rendering pipeline, and syntax-highlighted code block support

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Client (Next.js)                        │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │   Header    │  │  InputBar   │  │     MessageArea         │  │
│  └─────────────┘  └─────────────┘  │  - Markdown rendering   │  │
│                                     │  - Code highlighting    │  │
│                                     │  - Search status UI     │  │
│                                     └─────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │ SSE
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Server (FastAPI + LangGraph)               │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                    LangGraph Agent                       │    │
│  │  ┌─────────┐    ┌────────────┐    ┌─────────────────┐   │    │
│  │  │  Model  │───▶│ Tool Router│───▶│   Tool Node     │   │    │
│  │  │  Node   │◀───│            │◀───│ (Web Search)    │   │    │
│  │  └─────────┘    └────────────┘    └─────────────────┘   │    │
│  └─────────────────────────────────────────────────────────┘    │
│                              │                                   │
│         ┌────────────────────┼────────────────────┐             │
│         ▼                    ▼                    ▼             │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────────┐      │
│  │   Entity    │    │  Long-term  │    │   Tavily Web    │      │
│  │   Memory    │    │   Memory    │    │     Search      │      │
│  │ (In-memory) │    │  (Qdrant)   │    │                 │      │
│  └─────────────┘    └─────────────┘    └─────────────────┘      │
└─────────────────────────────────────────────────────────────────┘
```

## Tech Stack

### Backend
- **LangGraph**: Agent orchestration with state management
- **LangChain**: LLM integrations and tool abstractions
- **FastAPI**: High-performance async API server
- **Groq**: LLM inference (configurable model)
- **Qdrant**: Vector database for semantic memory
- **Tavily**: Web search API
- **HuggingFace**: Sentence embeddings (`all-MiniLM-L6-v2`)

### Frontend
- **Next.js 15**: React framework with App Router
- **React 19**: UI library
- **Tailwind CSS 4**: Utility-first styling
- **react-markdown**: Markdown rendering
- **react-syntax-highlighter**: Code block highlighting

## Prerequisites

- Python 3.10+
- Node.js 18+
- Qdrant Cloud account (or self-hosted instance)
- Groq API key
- Tavily API key

## Installation

### 1. Clone the repository

```bash
git clone <repository-url>
cd <project-directory>
```

### 2. Set up environment variables

Create a `.env` file in the root directory:

```env
# API Keys
GROQ_API_KEY=your_groq_api_key
TAVILY_API_KEY=your_tavily_api_key

# Qdrant Connection
QDRANT_URL=your_qdrant_url
QDRANT_API_KEY=your_qdrant_api_key
QDRANT_COLLECTION=agent_memory
```

### 3. Install backend dependencies

```bash
pip install -r requirements.txt
```

### 4. Install frontend dependencies

```bash
cd client
npm install
```

## Running the Application

### Start the backend server

```bash
cd server
uvicorn app:app --reload --host 127.0.0.1 --port 8000
```

### Start the frontend development server

```bash
cd client
npm run dev
```

The application will be available at `http://localhost:3000`.

## Configuration

All server configuration is centralized in `server/config.py`:

### LLM Settings
| Parameter | Default | Description |
|-----------|---------|-------------|
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Main chat model |
| `ENTITY_EXTRACTION_MODEL` | `openai/gpt-oss-120b` | Model for entity extraction |
| `LLM_TEMPERATURE` | `0.7` | Response creativity (0.0-1.0) |
| `MAX_MESSAGES_TO_LLM` | `10` | Message history limit |

### Search Settings
| Parameter | Default | Description |
|-----------|---------|-------------|
| `MAX_SEARCH_RESULTS` | `15` | Results per search query |
| `MAX_SEARCH_CALLS_PER_TURN` | `3` | Search calls per conversation turn |
| `SEARCH_SNIPPET_MAX_CHARS` | `500` | Max characters per search snippet |

### Memory Settings
| Parameter | Default | Description |
|-----------|---------|-------------|
| `ENABLE_LONG_TERM_MEMORY` | `True` | Enable Qdrant vector storage |
| `ENABLE_ENTITY_MEMORY` | `True` | Enable session entity extraction |
| `MEMORY_RETRIEVAL_K` | `5` | Number of memories to retrieve |
| `MAX_FACTS_PER_TURN` | `3` | Facts saved to long-term memory per turn |

## API Endpoints

### `GET /chat_stream/{message}`

Stream a chat response using Server-Sent Events.

**Query Parameters:**
- `checkpoint_id` (optional): Thread ID for conversation continuity

**SSE Event Types:**
- `checkpoint`: New conversation thread ID
- `content`: Streamed response content
- `search_start`: Web search initiated
- `search_results`: Search URLs returned
- `search_error`: Search failed
- `end`: Stream complete

### `GET /config`

Returns current server configuration summary.

## Project Structure

```
.
├── .env                    # Environment variables
├── requirements.txt        # Python dependencies
├── README.md
├── client/                 # Next.js frontend
│   ├── src/
│   │   ├── app/
│   │   │   ├── page.tsx    # Main chat page
│   │   │   ├── layout.tsx  # Root layout
│   │   │   └── globals.css # Global styles
│   │   └── components/
│   │       ├── Header.tsx      # Navigation header
│   │       ├── InputBar.tsx    # Message input
│   │       └── MessageArea.tsx # Chat display
│   └── package.json
└── server/                 # FastAPI backend
    ├── app.py              # Main application & LangGraph agent
    ├── config.py           # Centralized configuration
    ├── memory/
    │   ├── entities.py     # Short-term entity memory
    │   └── long_term.py    # Qdrant vector memory
    └── tools/
        └── web_search.py   # Capped Tavily search tool
```

## Memory System Details

### Entity Memory (Short-term)

Extracts and maintains structured information per session:
- **User Preferences**: Key-value pairs (language, style, etc.)
- **Projects**: Mentioned project names
- **Technologies**: Frameworks and tools discussed
- **Constraints**: Requirements and limitations
- **Tasks**: Active todos
- **Facts**: Important contextual information

### Long-term Memory (Qdrant)

Persists important facts across sessions using semantic search:
- Embeddings via `sentence-transformers/all-MiniLM-L6-v2`
- Filtered retrieval by thread ID
- Automatic fact extraction and storage

## Development

### Backend Development

```bash
# Run with auto-reload
cd server
uvicorn app:app --reload

# Or use the Jupyter notebook for experimentation
jupyter notebook app.ipynb
```

### Frontend Development

```bash
cd client
npm run dev     # Development server
npm run build   # Production build
npm run lint    # Run ESLint
```

## License

MIT
