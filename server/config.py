"""
Centralized Configuration for the Agent Server

=============================================================================
EDIT THESE VALUES DIRECTLY TO CONTROL THE ENTIRE APPLICATION
=============================================================================
"""

import os
from dotenv import load_dotenv

load_dotenv()
# Main chat model from Groq
# Options: llama-3.3-70b-versatile, llama-3.1-70b-versatile, llama-3.1-8b-instant, mixtral-8x7b-32768
GROQ_MODEL = "openai/gpt-oss-120b"

# Entity extraction model (smaller, faster)
ENTITY_EXTRACTION_MODEL = "openai/gpt-oss-120b"

# =============================================================================
# MESSAGE HISTORY CONFIGURATION
# =============================================================================

# Maximum number of recent messages to send to LLM (prevents context overflow)
# Entity memory summarizes older context, so we don't need full history
MAX_MESSAGES_TO_LLM = 10

# Temperature for main model (0.0 = deterministic, 1.0 = creative)
LLM_TEMPERATURE = 0.7


# Maximum search results per query
MAX_SEARCH_RESULTS = 15

# Maximum search calls allowed per turn
MAX_SEARCH_CALLS_PER_TURN = 3

# Maximum characters for search snippet
SEARCH_SNIPPET_MAX_CHARS = 500

# Include full raw content in search results
SEARCH_INCLUDE_RAW_CONTENT = False

# =============================================================================
# VECTOR DATABASE (POSTGRES + PGVECTOR) CONFIGURATION
# =============================================================================

# Postgres connection string (keep in .env). Neon example:
#   postgresql://user:password@ep-xxxx-pooler.region.aws.neon.tech/neondb?sslmode=require
DATABASE_URL = os.getenv("DATABASE_URL")

# Table that stores long-term facts (created automatically)
MEMORY_TABLE = os.getenv("MEMORY_TABLE", "sift_memories")

# Enable/disable long-term memory
ENABLE_LONG_TERM_MEMORY = True

# Number of memories to retrieve per query
MEMORY_RETRIEVAL_K = 5

# Maximum characters for memory context injection
MEMORY_CONTEXT_MAX_CHARS = 1500

# Embedding model for semantic search (run with FastEmbed on ONNX Runtime, no PyTorch)
EMBEDDING_MODEL = "sentence-transformers/all-MiniLM-L6-v2"
EMBEDDING_DIM = 384

# =============================================================================
# ENTITY MEMORY CONFIGURATION
# =============================================================================

# Enable/disable entity extraction
ENABLE_ENTITY_MEMORY = True

# Max facts to save to long-term memory per turn
MAX_FACTS_PER_TURN = 3

# Minimum fact length to save (filters out noise)
MIN_FACT_LENGTH = 10

# =============================================================================
# CORS CONFIGURATION
# =============================================================================

# Allowed origins, comma-separated in the ALLOWED_ORIGINS env var
# (e.g. "https://sift.vercel.app,http://localhost:3000")
CORS_ORIGINS = [
    o.strip()
    for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")
    if o.strip()
]
# Optional regex for extra origins, e.g. Vercel preview deployments
CORS_ORIGIN_REGEX = os.getenv("ALLOWED_ORIGIN_REGEX") or None

# =============================================================================
# ABUSE PROTECTION (the API spends Groq and Tavily credits)
# =============================================================================

# Longest user message accepted, in characters
MAX_MESSAGE_CHARS = int(os.getenv("MAX_MESSAGE_CHARS", "2000"))

# Requests allowed per client IP per window
RATE_LIMIT_REQUESTS = int(os.getenv("RATE_LIMIT_REQUESTS", "10"))
RATE_LIMIT_WINDOW_SECONDS = int(os.getenv("RATE_LIMIT_WINDOW_SECONDS", "60"))


# =============================================================================
# DO NOT EDIT BELOW - Helper function
# =============================================================================

def get_config_summary() -> dict:
    """Return a summary of current configuration."""
    return {
        "llm": {
            "model": GROQ_MODEL,
            "entity_model": ENTITY_EXTRACTION_MODEL,
            "temperature": LLM_TEMPERATURE,
        },
        "search": {
            "max_results": MAX_SEARCH_RESULTS,
            "max_calls_per_turn": MAX_SEARCH_CALLS_PER_TURN,
            "snippet_max_chars": SEARCH_SNIPPET_MAX_CHARS,
            "include_raw_content": SEARCH_INCLUDE_RAW_CONTENT,
        },
        "vector_db": {
            "enabled": ENABLE_LONG_TERM_MEMORY,
            "table": MEMORY_TABLE,
            "retrieval_k": MEMORY_RETRIEVAL_K,
            "embedding_model": EMBEDDING_MODEL,
        },
        "entity_memory": {
            "enabled": ENABLE_ENTITY_MEMORY,
            "max_facts_per_turn": MAX_FACTS_PER_TURN,
        },
    }
