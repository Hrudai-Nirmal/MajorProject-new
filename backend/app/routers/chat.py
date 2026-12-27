"""Answer disclosure questions using retrieved evidence and Groq generation."""

from fastapi import APIRouter
from pydantic import BaseModel

from app.services.groq_service import answer_question
from app.services.retrieval import retrieve_top_k

router = APIRouter()


class ChatRequest(BaseModel):
    question: str
    market: str | None = None
    top_k: int = 5


class ChatResponse(BaseModel):
    answer: str
    sources: list[dict]


@router.post("/", response_model=ChatResponse)
def chat(req: ChatRequest):
    """Return the generated answer and the exact passages supplied to Groq."""
    chunks = retrieve_top_k(req.question, k=req.top_k, market=req.market)
    if not chunks:
        return ChatResponse(answer="I couldn't find a disclosure matching that question in the indexed sources.", sources=[])
    answer = answer_question(req.question, chunks)
    return ChatResponse(answer=answer, sources=chunks)
