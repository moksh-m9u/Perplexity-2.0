"""
Long-Term Semantic Memory with Postgres + pgvector

Facts extracted from a conversation are embedded (FastEmbed, MiniLM, 384-dim)
and stored in a Postgres table. Each question retrieves the closest facts for
its own conversation (thread_id).

Retrieval is an exact nearest-neighbour scan over one conversation's rows,
filtered by an index on thread_id. A conversation holds a handful of facts, so
an approximate index (HNSW) would add cost without any benefit.
"""

from typing import Any
from langchain_core.documents import Document

from config import (
    DATABASE_URL,
    MEMORY_TABLE,
    ENABLE_LONG_TERM_MEMORY,
    MEMORY_RETRIEVAL_K,
    MEMORY_CONTEXT_MAX_CHARS,
    EMBEDDING_MODEL,
    EMBEDDING_DIM,
)

# Lazy-initialized globals
_pool = None
_embeddings = None


def _get_pool():
    """Connection pool, created on first use."""
    global _pool
    if _pool is None:
        if not DATABASE_URL:
            raise ValueError("DATABASE_URL environment variable is not set")

        from psycopg_pool import ConnectionPool

        _pool = ConnectionPool(
            conninfo=DATABASE_URL,
            min_size=1,
            max_size=4,
            # Neon suspends idle databases and closes connections: test each one
            # before use and recycle old ones instead of failing the request.
            check=ConnectionPool.check_connection,
            max_lifetime=300,
            # Safe behind PgBouncer-style poolers (Neon's -pooler endpoint)
            kwargs={"prepare_threshold": None},
            open=True,
            timeout=15,
        )
        _ensure_table()
    return _pool


def _get_embeddings():
    """Lazy initialization of embeddings model."""
    global _embeddings
    if _embeddings is None:
        # FastEmbed runs the model on ONNX Runtime: no PyTorch, small image, low RAM
        from langchain_community.embeddings import FastEmbedEmbeddings
        _embeddings = FastEmbedEmbeddings(model_name=EMBEDDING_MODEL)
    return _embeddings


def _ensure_table() -> None:
    """Create the extension, table and index if they don't exist."""
    with _pool.connection() as conn:
        conn.execute("CREATE EXTENSION IF NOT EXISTS vector")
        conn.execute(
            f"""
            CREATE TABLE IF NOT EXISTS {MEMORY_TABLE} (
                id         bigserial PRIMARY KEY,
                thread_id  text NOT NULL,
                content    text NOT NULL,
                created_at timestamptz NOT NULL DEFAULT now(),
                embedding  vector({EMBEDDING_DIM}) NOT NULL
            )
            """
        )
        conn.execute(
            f"CREATE INDEX IF NOT EXISTS {MEMORY_TABLE}_thread_idx ON {MEMORY_TABLE} (thread_id)"
        )


def _vector_literal(values: list[float]) -> str:
    return "[" + ",".join(f"{v:.6f}" for v in values) + "]"


def warm_up() -> None:
    """Load the embedding model and connect to Postgres at startup, not on the first chat."""
    if ENABLE_LONG_TERM_MEMORY:
        _get_embeddings().embed_query("warm up")
        _get_pool()


def retrieve_memories(
    query: str,
    metadata_filter: dict[str, Any] | None = None,
    k: int | None = None
) -> list[Document]:
    """
    Retrieve the top-k facts closest to the query, for one conversation.
    """
    if not ENABLE_LONG_TERM_MEMORY:
        return []

    if k is None:
        k = MEMORY_RETRIEVAL_K

    thread_id = (metadata_filter or {}).get("thread_id")
    if not thread_id:
        return []  # facts are scoped to a conversation; never search across all of them

    try:
        vector = _vector_literal(_get_embeddings().embed_query(query))
        with _get_pool().connection() as conn:
            rows = conn.execute(
                f"""
                SELECT content FROM {MEMORY_TABLE}
                WHERE thread_id = %s
                ORDER BY embedding <=> %s::vector
                LIMIT %s
                """,
                (thread_id, vector, k),
            ).fetchall()
        return [Document(page_content=row[0], metadata={"thread_id": thread_id}) for row in rows]

    except Exception as e:
        print(f"[long_term] Error retrieving memories: {e}")
        return []


def save_memory(
    text: str,
    metadata: dict[str, Any] | None = None
) -> None:
    """
    Store one fact for a conversation (skipped if the same fact is already stored).
    """
    if not ENABLE_LONG_TERM_MEMORY:
        return

    if not text or not text.strip():
        return

    thread_id = (metadata or {}).get("thread_id")
    if not thread_id:
        return

    text = text.strip()
    try:
        vector = _vector_literal(_get_embeddings().embed_query(text))
        with _get_pool().connection() as conn:
            conn.execute(
                f"""
                INSERT INTO {MEMORY_TABLE} (thread_id, content, embedding)
                SELECT %s, %s, %s::vector
                WHERE NOT EXISTS (
                    SELECT 1 FROM {MEMORY_TABLE} WHERE thread_id = %s AND content = %s
                )
                """,
                (thread_id, text, vector, thread_id, text),
            )
    except Exception as e:
        print(f"[long_term] Error saving memory: {e}")


def format_memories_for_context(documents: list[Document], max_chars: int | None = None) -> str:
    """
    Format retrieved documents into a compact context string.
    """
    if not documents:
        return ""

    if max_chars is None:
        max_chars = MEMORY_CONTEXT_MAX_CHARS

    parts = []
    total_chars = 0

    for doc in documents:
        content = doc.page_content.strip()
        if len(content) > 300:
            content = content[:297] + "..."

        entry = f"- {content}"

        if total_chars + len(entry) > max_chars:
            break

        parts.append(entry)
        total_chars += len(entry) + 1

    return "\n".join(parts)
