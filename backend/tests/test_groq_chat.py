"""Verify that the public chat endpoint sends its retrieved evidence to Groq."""

import os
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ.setdefault("GEMINI_API_KEY", "test-gemini-key")
os.environ.setdefault("GROQ_API_KEY", "test-groq-key")
os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "test-supabase-key")

from app.main import app  # noqa: E402
from app.routers import chat as chat_router  # noqa: E402
from app.services import groq_service  # noqa: E402


class GroqChatTests(unittest.TestCase):
    def test_chat_uses_groq_and_keeps_the_disclosure_period(self):
        question = "What was revenue in Q4 FY2026?"
        passage = {
            "company": "Example Corp",
            "market": "US",
            "doc_type": "earnings_release",
            "fiscal_period": "Q4 FY2026",
            "text": "Revenue was $900 million.",
        }
        answer = "Example Corp reported $900 million in revenue."
        completion = SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=answer))])

        with (
            patch.object(chat_router, "retrieve_top_k", return_value=[passage]) as retrieve,
            patch.object(groq_service.client.chat.completions, "create", return_value=completion) as generate,
            TestClient(app) as api,
        ):
            response = api.post("/api/chat/", json={"question": question, "market": "US", "top_k": 3})

        self.assertEqual(response.json(), {"answer": answer, "sources": [passage]})
        self.assertEqual(response.status_code, 200)
        retrieve.assert_called_once_with(question, k=3, market="US")
        generate.assert_called_once()
        request = generate.call_args.kwargs
        self.assertEqual(request["model"], groq_service.GROQ_GENERATION_MODEL)
        self.assertIn("[Example Corp / US / earnings_release / Q4 FY2026]", request["messages"][0]["content"])

    def test_chat_skips_generation_when_no_disclosure_matches(self):
        with (
            patch.object(chat_router, "retrieve_top_k", return_value=[]),
            patch.object(groq_service.client.chat.completions, "create") as generate,
            TestClient(app) as api,
        ):
            response = api.post("/api/chat/", json={"question": "What was revenue in Q1 FY2099?"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["sources"], [])
        generate.assert_not_called()
