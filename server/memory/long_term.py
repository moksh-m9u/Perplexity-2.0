"""
Long-Term Semantic Memory with Qdrant

Implements long-term semantic memory backed by Qdrant, following
LangChain's QdrantVectorStore patterns.
"""

from typing import Any
from langchain_core.documents import Document

# Import from centralized config
from config import (
    QDRANT_URL,
    QDRANT_API_KEY,
    QDRANT_COLLECTION,
    ENABLE_LONG_TERM_MEMORY,
    MEMORY_RETRIEVAL_K,
    MEMORY_CONTEXT_MAX_CHARS,
    EMBEDDING_MODEL,
    EMBEDDING_DIM,
)

# Lazy-initialized globals
_client = None
_embeddings = None
_vectorstore = None
_initialized = False


def _get_client():
    """Lazy initialization of Qdrant client."""
    global _client
    if _client is None:
        if not QDRANT_URL:
            raise ValueError("QDRANT_URL environment variable is not set")
        
        from qdrant_client import QdrantClient
        _client = QdrantClient(
            url=QDRANT_URL,
            api_key=QDRANT_API_KEY,
            prefer_grpc=True,
        )
    return _client


def _get_embeddings():
    """Lazy initialization of embeddings model."""
    global _embeddings
    if _embeddings is None:
        # FastEmbed runs the model on ONNX Runtime: no PyTorch, small image, low RAM
        from langchain_community.embeddings import FastEmbedEmbeddings
        _embeddings = FastEmbedEmbeddings(model_name=EMBEDDING_MODEL)
    return _embeddings


def _ensure_collection_exists() -> None:
    """Ensure the Qdrant collection exists with proper indexes."""
    from qdrant_client.http.models import Distance, VectorParams, PayloadSchemaType
    from qdrant_client.http.exceptions import UnexpectedResponse
    
    client = _get_client()
    
    try:
        collections = client.get_collections().collections
        collection_names = [c.name for c in collections]
        
        if QDRANT_COLLECTION not in collection_names:
            client.create_collection(
                collection_name=QDRANT_COLLECTION,
                vectors_config=VectorParams(
                    size=EMBEDDING_DIM,
                    distance=Distance.COSINE,
                ),
            )
        
        # Create payload index for thread_id filtering
        try:
            client.create_payload_index(
                collection_name=QDRANT_COLLECTION,
                field_name="metadata.thread_id",
                field_schema=PayloadSchemaType.KEYWORD,
            )
        except Exception:
            # Index might already exist
            pass
            
    except UnexpectedResponse:
        pass


def _get_vectorstore():
    """Lazy initialization of vectorstore."""
    global _vectorstore, _initialized
    if _vectorstore is None:
        _ensure_collection_exists()
        
        from langchain_qdrant import QdrantVectorStore
        _vectorstore = QdrantVectorStore(
            client=_get_client(),
            collection_name=QDRANT_COLLECTION,
            embedding=_get_embeddings(),
        )
        _initialized = True
    return _vectorstore


def warm_up() -> None:
    """Load the embedding model and connect to Qdrant at startup, not on the first chat."""
    if ENABLE_LONG_TERM_MEMORY:
        _get_embeddings().embed_query("warm up")
        _get_vectorstore()


def retrieve_memories(
    query: str,
    metadata_filter: dict[str, Any] | None = None,
    k: int | None = None
) -> list[Document]:
    """
    Retrieve top-k semantic memories from Qdrant.
    """
    if not ENABLE_LONG_TERM_MEMORY:
        return []
    
    if k is None:
        k = MEMORY_RETRIEVAL_K
    
    try:
        vectorstore = _get_vectorstore()
        
        search_kwargs = {"k": k}
        
        if metadata_filter:
            from qdrant_client.http.models import Filter, FieldCondition, MatchValue
            
            conditions = []
            for key, value in metadata_filter.items():
                conditions.append(
                    FieldCondition(
                        key=f"metadata.{key}",
                        match=MatchValue(value=value),
                    )
                )
            
            if conditions:
                search_kwargs["filter"] = Filter(must=conditions)
        
        retriever = vectorstore.as_retriever(search_kwargs=search_kwargs)
        return retriever.invoke(query)
    
    except Exception as e:
        print(f"[long_term] Error retrieving memories: {e}")
        return []


def save_memory(
    text: str,
    metadata: dict[str, Any] | None = None
) -> None:
    """
    Persist a semantic memory to Qdrant.
    """
    if not ENABLE_LONG_TERM_MEMORY:
        return
    
    if not text or not text.strip():
        return
    
    try:
        vectorstore = _get_vectorstore()
        vectorstore.add_texts(
            texts=[text],
            metadatas=[metadata] if metadata else None,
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
