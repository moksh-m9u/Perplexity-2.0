"""
Entity-Based Short-Term Memory (Session-Scoped)

Maintains a compact, structured in-memory representation of the current
conversation state (entities, preferences, tasks) instead of raw message history.
"""

import re
from typing import Any
from dataclasses import dataclass, field
from langchain_core.messages import BaseMessage, HumanMessage, AIMessage
from langchain_groq import ChatGroq
import json

# Import from centralized config
from config import (
    ENTITY_EXTRACTION_MODEL,
    ENABLE_ENTITY_MEMORY,
    MAX_FACTS_PER_TURN,
    MIN_FACT_LENGTH,
)


@dataclass
class EntityState:
    """Structured entity memory for a session."""
    user_preferences: dict[str, Any] = field(default_factory=dict)
    projects: list[str] = field(default_factory=list)
    technologies: list[str] = field(default_factory=list)
    constraints: list[str] = field(default_factory=list)
    tasks: list[str] = field(default_factory=list)
    facts: list[str] = field(default_factory=list)


# In-memory store keyed by thread_id
_entity_store: dict[str, EntityState] = {}

# Small LLM for entity extraction (reuse existing or create minimal)
_extraction_llm = None


def _get_extraction_llm():
    """Lazy initialization of extraction LLM."""
    global _extraction_llm
    if _extraction_llm is None:
        # disable_streaming: this call runs inside the chat graph, and without it
        # LangChain streams its JSON tokens into the user's answer.
        _extraction_llm = ChatGroq(
            model=ENTITY_EXTRACTION_MODEL,
            temperature=0,
            disable_streaming=True,
            tags=[EXTRACTION_TAG],
        )
    return _extraction_llm


# Events from the extraction call carry this tag so the stream can ignore them
EXTRACTION_TAG = "memory_extraction"

# Filled with str.replace, not str.format: the example JSON below contains braces
EXTRACTION_PROMPT = """Analyze the following conversation messages and extract structured information.
Return a JSON object with these fields (use empty arrays/objects if nothing found):
- user_preferences: object with preference key-value pairs (e.g., {"language": "Python", "style": "concise"})
- projects: array of project names mentioned
- technologies: array of technologies/frameworks mentioned
- constraints: array of constraints or requirements mentioned
- tasks: array of tasks or todos mentioned
- facts: array of important facts about the user or context

Messages:
{messages}

Return ONLY valid JSON, no explanation."""


async def extract_entities(messages: list[BaseMessage]) -> dict:
    """
    Extract entities and facts from the latest messages using a small LLM call.
    """
    if not ENABLE_ENTITY_MEMORY:
        return {}
    
    if not messages:
        return {}
    
    # Only process recent messages (last 5) to keep extraction focused
    recent_messages = messages[-5:]
    
    # Format messages for extraction
    formatted = []
    for msg in recent_messages:
        role = "User" if isinstance(msg, HumanMessage) else "Assistant"
        content = msg.content if isinstance(msg.content, str) else str(msg.content)
        formatted.append(f"{role}: {content}")
    
    messages_text = "\n".join(formatted)
    
    try:
        llm = _get_extraction_llm()
        prompt = EXTRACTION_PROMPT.replace("{messages}", messages_text)
        result = await llm.ainvoke(prompt)
    except Exception as e:
        print(f"[entities] Extraction call failed: {e!r}")
        return {}

    parsed = _parse_json_object(result.content)
    if parsed is None:
        print(f"[entities] Could not parse extraction output: {str(result.content)[:200]!r}")
        return {}
    return parsed


def _parse_json_object(content: Any) -> dict | None:
    """Pull a JSON object out of a model reply, tolerating code fences and extra prose."""
    if isinstance(content, list):  # some models return a list of content blocks
        content = "".join(c if isinstance(c, str) else c.get("text", "") for c in content)
    if not isinstance(content, str):
        return None

    content = content.strip()
    candidates = [content]
    start, end = content.find("{"), content.rfind("}")
    if start != -1 and end > start:
        candidates.append(content[start:end + 1])

    for text in candidates:
        try:
            value = json.loads(text)
        except json.JSONDecodeError:
            continue
        if isinstance(value, dict):
            return value
    return None


def update_entity_state(thread_id: str, entities: dict) -> None:
    """
    Update the in-memory entity store for a given thread.
    """
    if not ENABLE_ENTITY_MEMORY:
        return
    
    if thread_id not in _entity_store:
        _entity_store[thread_id] = EntityState()
    
    state = _entity_store[thread_id]
    
    # Merge preferences (update existing, add new)
    if "user_preferences" in entities and isinstance(entities["user_preferences"], dict):
        state.user_preferences.update(entities["user_preferences"])
    
    # Append unique items to lists
    for field_name in ["projects", "technologies", "constraints", "tasks", "facts"]:
        if field_name in entities and isinstance(entities[field_name], list):
            existing = getattr(state, field_name)
            for item in entities[field_name]:
                if isinstance(item, str) and item.strip() and item not in existing:
                    existing.append(item)


def get_entity_context(thread_id: str) -> str:
    """
    Return a compact summary of entity state for injection into SystemMessage.
    """
    if not ENABLE_ENTITY_MEMORY:
        return ""
    
    if thread_id not in _entity_store:
        return ""
    
    state = _entity_store[thread_id]
    parts = []
    
    if state.user_preferences:
        prefs = ", ".join(f"{k}: {v}" for k, v in state.user_preferences.items())
        parts.append(f"Preferences: {prefs}")
    
    if state.projects:
        parts.append(f"Projects: {', '.join(state.projects[:5])}")
    
    if state.technologies:
        parts.append(f"Technologies: {', '.join(state.technologies[:10])}")
    
    if state.constraints:
        parts.append(f"Constraints: {'; '.join(state.constraints[:5])}")
    
    if state.tasks:
        parts.append(f"Active tasks: {'; '.join(state.tasks[:5])}")
    
    if state.facts:
        parts.append(f"Known facts: {'; '.join(state.facts[:5])}")
    
    return "\n".join(parts)


def clear_entity_state(thread_id: str) -> None:
    """Clear entity state for a thread (useful for testing)."""
    if thread_id in _entity_store:
        del _entity_store[thread_id]


def get_max_facts_per_turn() -> int:
    """Get the configured max facts per turn."""
    return MAX_FACTS_PER_TURN


def get_min_fact_length() -> int:
    """Get the configured minimum fact length."""
    return MIN_FACT_LENGTH
