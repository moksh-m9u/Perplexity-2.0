"""Regression tests for memory extraction.

The extraction prompt once used str.format() on text containing a literal JSON
example, which raised KeyError; a blanket `except` then hid it, so memory silently
never worked. These tests fail loudly if that happens again.

Run:  python -m pytest tests     (or: python tests/test_entities.py)
"""
import asyncio
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage, HumanMessage

import memory.entities as ent

PAYLOAD = {"user_preferences": {"language": "Python"}, "projects": ["Sift"], "technologies": [],
           "constraints": [], "tasks": [], "facts": ["The user's name is Moksh"]}


def _extract_with_reply(reply: str) -> dict:
    ent._extraction_llm = GenericFakeChatModel(messages=iter([AIMessage(content=reply)]))
    return asyncio.run(ent.extract_entities([HumanMessage(content="my name is Moksh")]))


def test_prompt_is_filled_in():
    prompt = ent.EXTRACTION_PROMPT.replace("{messages}", "User: hi")
    assert "User: hi" in prompt and "{messages}" not in prompt


def test_extraction_returns_facts_from_plain_json():
    assert _extract_with_reply(json.dumps(PAYLOAD))["facts"] == ["The user's name is Moksh"]


def test_extraction_tolerates_code_fences_and_prose():
    reply = "Sure, here you go:\n```json\n" + json.dumps(PAYLOAD) + "\n```"
    assert _extract_with_reply(reply)["projects"] == ["Sift"]


def test_unparseable_output_gives_empty_dict():
    assert _extract_with_reply("I cannot do that") == {}


def test_entity_state_ignores_non_string_items():
    ent.clear_entity_state("t")
    ent.update_entity_state("t", {"facts": ["good fact", {"bad": 1}, "", None], "projects": ["P"]})
    context = ent.get_entity_context("t")
    assert "good fact" in context and "bad" not in context


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
            print("ok", name)
