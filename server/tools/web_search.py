"""
Capped Web Search with TavilySearchResults

Enforces per-turn caps on search calls to prevent context explosion.
"""

from typing import Any
from langchain_community.tools.tavily_search import TavilySearchResults
from langchain_core.tools import BaseTool
import json

# Import from centralized config
from config import (
    MAX_SEARCH_RESULTS,
    MAX_SEARCH_CALLS_PER_TURN,
    SEARCH_SNIPPET_MAX_CHARS,
    SEARCH_INCLUDE_RAW_CONTENT,
)

# Per-thread search call counter
_search_call_counts: dict[str, int] = {}

# Lazy-initialized search tool
_base_search_tool = None


def _get_base_search_tool():
    """Lazy initialization of the base search tool (after env vars are loaded)."""
    global _base_search_tool
    if _base_search_tool is None:
        _base_search_tool = TavilySearchResults(
            max_results=MAX_SEARCH_RESULTS,
            include_answer=False,
            include_raw_content=SEARCH_INCLUDE_RAW_CONTENT,
        )
    return _base_search_tool


def reset_search_count(thread_id: str) -> None:
    """Reset the search call counter for a thread (call at start of each turn)."""
    _search_call_counts[thread_id] = 0


def get_search_count(thread_id: str) -> int:
    """Get current search call count for a thread."""
    return _search_call_counts.get(thread_id, 0)


def _increment_search_count(thread_id: str) -> int:
    """Increment and return the search call count."""
    current = _search_call_counts.get(thread_id, 0)
    _search_call_counts[thread_id] = current + 1
    return current + 1


def _trim_search_result(result: dict) -> dict:
    """
    Trim a single search result to essential fields with configurable snippet length.
    """
    content = result.get("content", "")
    max_chars = SEARCH_SNIPPET_MAX_CHARS
    
    if len(content) > max_chars:
        snippet = content[:max_chars] + "..."
    else:
        snippet = content
    
    return {
        "title": result.get("title", ""),
        "url": result.get("url", ""),
        "snippet": snippet,
    }


def _trim_search_results(results: list[dict]) -> list[dict]:
    """Trim all search results to compact format."""
    return [_trim_search_result(r) for r in results if isinstance(r, dict)]


class CappedTavilySearchTool(BaseTool):
    """
    A capped wrapper around TavilySearchResults that enforces per-turn limits
    and trims output for compact context.
    """

    name: str = "tavily_search_results_json"
    description: str = (
        "Search the web for current information. Input should be a search query string."
    )

    # Track thread_id for cap enforcement
    _current_thread_id: str | None = None

    def set_thread_id(self, thread_id: str) -> None:
        """Set the current thread ID for cap tracking."""
        self._current_thread_id = thread_id

    def _run(self, query: str) -> str:
        """Synchronous run - not typically used but required by BaseTool."""
        import asyncio

        return asyncio.run(self._arun(query))

    async def _arun(self, query: str) -> str:
        """
        Execute search with cap enforcement and result trimming.
        """
        thread_id = self._current_thread_id or "default"

        # Check cap
        current_count = get_search_count(thread_id)
        if current_count >= MAX_SEARCH_CALLS_PER_TURN:
            return json.dumps({
                "error": "search_limit_exceeded",
                "message": f"Search quota for this turn is exhausted ({MAX_SEARCH_CALLS_PER_TURN} calls max).",
            })

        # Increment counter
        _increment_search_count(thread_id)

        try:
            # Execute the actual search (lazy init)
            search_tool = _get_base_search_tool()
            results = await search_tool.ainvoke({"query": query})

            # Handle different result formats
            if isinstance(results, str):
                try:
                    parsed = json.loads(results)
                    if isinstance(parsed, list):
                        trimmed = _trim_search_results(parsed)
                        return json.dumps(trimmed)
                except json.JSONDecodeError:
                    return results
            elif isinstance(results, list):
                trimmed = _trim_search_results(results)
                return json.dumps(trimmed)
            else:
                return str(results)

        except Exception as e:
            return json.dumps({
                "error": "search_failed",
                "message": str(e),
            })


# Singleton instance
capped_tavily_tool = CappedTavilySearchTool()


async def execute_capped_search(query: str, thread_id: str) -> Any:
    """
    Convenience function to execute a capped search with thread context.
    """
    capped_tavily_tool.set_thread_id(thread_id)
    result = await capped_tavily_tool._arun(query)

    try:
        return json.loads(result)
    except json.JSONDecodeError:
        return result
