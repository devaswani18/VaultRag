"""Query router: POST /query — RAG question-answering endpoint.

Auth required on all routes. Full chunk text is NEVER returned; only snippets
of at most 200 characters per source are included in the response.
Orchestration is delegated to vaultrag.rag.query_service.
"""

from __future__ import annotations

import base64
import binascii
import logging
import re
from typing import Any, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, field_validator

from vaultrag.auth.dependencies import get_ctx
from vaultrag.clients import gemini as gemini_client
from vaultrag.clients.dynamo import TenantRepo
from vaultrag.context import RequestContext
from vaultrag.errors import ValidationFailed
from vaultrag.rag.generate import answer as generate_answer
from vaultrag.rag.query_service import execute_query
from vaultrag.rag.retrieve import retrieve
from vaultrag.security.pii_guard import apply_policy

__all__ = ["TenantRepo", "generate_answer", "retrieve", "router"]

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/query", tags=["query"])

DOC_ID_PATTERN = re.compile(r"^[a-zA-Z0-9_-]{1,64}$")
ALLOWED_AUDIO_MIME_TYPES = frozenset(
    {
        "audio/webm",
        "audio/mp4",
        "audio/ogg",
        "audio/wav",
        "audio/x-wav",
        "audio/mpeg",
        "audio/mp3",
    }
)
MAX_AUDIO_BYTES = 3 * 1024 * 1024


class QueryRequest(BaseModel):
    question: str = Field(
        ..., min_length=1, max_length=1000, description="Natural-language question"
    )
    top_k: int = Field(6, ge=1, le=10, description="Maximum number of chunks to retrieve (1-10)")
    doc_ids: list[str] | None = Field(
        None, description="Optional document IDs to scope search (max 20)"
    )
    conversation_id: str | None = Field(
        None, description="Optional conversation ID for conversation history tracking"
    )
    search_mode: Literal["hybrid", "semantic", "keyword"] | None = Field(
        None,
        description="Retrieval strategy: hybrid (Vector + BM25 RRF), semantic, or keyword",
    )
    language: Literal["auto", "en", "hi"] | None = Field(
        None,
        description="Preferred answer language: auto (detect Hindi/English), en, or hi",
    )

    @field_validator("doc_ids")
    @classmethod
    def validate_doc_ids(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return None
        if not v:
            return None
        if len(v) > 20:
            raise ValueError("doc_ids cannot contain more than 20 items")
        deduped: list[str] = []
        seen: set[str] = set()
        for doc_id in v:
            if not isinstance(doc_id, str) or not DOC_ID_PATTERN.match(doc_id):
                raise ValueError(f"Invalid doc_id format: '{doc_id}'")
            if doc_id not in seen:
                seen.add(doc_id)
                deduped.append(doc_id)
        if len(deduped) > 20:
            raise ValueError("doc_ids cannot contain more than 20 items")
        return deduped or None


class TranscribeRequest(BaseModel):
    audio_base64: str = Field(
        ..., min_length=1, max_length=4_500_000, description="Base64-encoded audio recording"
    )
    mime_type: str = Field("audio/webm", description="MIME type of recorded audio")
    language_hint: Literal["auto", "en", "hi"] | None = Field(
        "auto", description="Preferred transcription language hint"
    )


@router.post("")
async def query(
    req: QueryRequest,
    ctx: RequestContext = Depends(get_ctx),  # noqa: B008
) -> dict[str, Any]:
    """Answer a question using the tenant's ingested documents with Trust Layer guards."""
    import vaultrag.api.routers.query as _current_module

    return execute_query(
        ctx,
        req.question,
        top_k=req.top_k,
        doc_ids=req.doc_ids,
        conversation_id=req.conversation_id,
        search_mode=req.search_mode,
        language=req.language,
        retrieve_fn=_current_module.retrieve,
        generate_fn=_current_module.generate_answer,
        tenant_repo_cls=_current_module.TenantRepo,
    )


@router.post("/transcribe")
async def transcribe(
    req: TranscribeRequest,
    ctx: RequestContext = Depends(get_ctx),  # noqa: B008
) -> dict[str, str]:
    """Transcribe a recorded voice question (English/Hindi/Hinglish) using Gemini audio."""
    base_mime = req.mime_type.split(";")[0].strip().lower()
    if base_mime not in ALLOWED_AUDIO_MIME_TYPES:
        raise ValidationFailed(
            f"Unsupported audio format '{base_mime}'. Allowed: webm, mp4, ogg, wav, mp3"
        )

    payload_b64 = req.audio_base64.strip()
    if "," in payload_b64 and payload_b64.startswith("data:"):
        payload_b64 = payload_b64.split(",", 1)[1]

    try:
        audio_bytes = base64.b64decode(payload_b64, validate=True)
    except (binascii.Error, ValueError):
        raise ValidationFailed("Invalid base64 audio payload") from None

    if not audio_bytes:
        raise ValidationFailed("Recorded audio is empty")
    if len(audio_bytes) > MAX_AUDIO_BYTES:
        raise ValidationFailed("Audio recording exceeds 3 MB limit")

    result = gemini_client.transcribe_audio(
        audio_bytes,
        mime_type=base_mime,
        language_hint=req.language_hint or "auto",
    )
    transcript = result.get("transcript", "").strip()

    # Enforce tenant PII policy on returned transcript
    import vaultrag.api.routers.query as _current_module

    try:
        tenant_rec = _current_module.TenantRepo().get(ctx.tenant_id) or {}
        pii_mode = str(tenant_rec.get("settings", {}).get("pii_mode", "redact")).strip().lower()
    except Exception:
        pii_mode = "redact"

    if transcript:
        pii_res = apply_policy(transcript, mode=pii_mode)
        if pii_res.blocked:
            raise ValidationFailed("Recorded question appears to contain sensitive identifiers")
        if pii_mode == "redact":
            transcript = pii_res.text

    return {
        "transcript": transcript,
        "detected_language": result.get("detected_language", "en"),
    }
