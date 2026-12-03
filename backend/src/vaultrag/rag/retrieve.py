"""RAG retrieval layer: embeds a question and fetches the top-k relevant chunks.

All searches go through ``build_filter`` (security/acl.py) so that results are
always scoped to the caller's tenant.  Stage 12 will extend the filter to
enforce visibility rules.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field

from vaultrag.clients import gemini as gemini_client
from vaultrag.clients import qdrant as qdrant_client
from vaultrag.context import RequestContext
from vaultrag.rag.hybrid import (
    extract_keywords,
    fuse_hybrid_results,
    normalize_search_mode,
)
from vaultrag.security.acl import build_filter, build_scoped_filter

logger = logging.getLogger(__name__)


@dataclass
class RetrievedChunk:
    """A single chunk returned from Qdrant search."""

    chunk_id: str
    doc_id: str
    filename: str
    page: int | None
    text: str
    score: float
    injection_risk: str = "low"
    visibility: str = "tenant"
    allowed_roles: list[str] = field(default_factory=list)
    allowed_users: list[str] = field(default_factory=list)
    match_type: str = "semantic"
    dense_score: float | None = None
    bm25_score: float = 0.0
    matched_terms: list[str] = field(default_factory=list)


def retrieve(
    ctx: RequestContext,
    question: str,
    top_k: int = 6,
    *,
    query_vector: list[float] | None = None,
    doc_ids: list[str] | None = None,
    search_mode: str = "semantic",
    lexical_query: str | None = None,
) -> list[RetrievedChunk]:
    """Retrieve top-*top_k* chunks using semantic, keyword, or hybrid (RRF) search.

    The Qdrant search is **always** scoped to ``ctx.tenant_id`` via
    :func:`~vaultrag.security.acl.build_filter`.  Never pass ad-hoc filters
    directly to the Qdrant client from this layer.
    """
    eff_mode = normalize_search_mode(search_mode, default="semantic")
    effective_lex_query = (lexical_query or question).strip()

    # 1. Build mandatory tenant-scoped ACL filter
    acl_filter = build_scoped_filter(ctx, doc_ids) if doc_ids else build_filter(ctx)

    # 2. Fetch dense candidates unless strict keyword-only mode
    dense_points = []
    if eff_mode != "keyword":
        if query_vector is None:
            vectors = gemini_client.embed_texts([question], task_type="RETRIEVAL_QUERY")
            if not vectors:
                logger.warning(
                    "Embedding returned empty result for question (len=%d)", len(question)
                )
                return []
            effective_vector = vectors[0]
        else:
            effective_vector = query_vector

        dense_limit = top_k if eff_mode == "semantic" else max(top_k * 3, 15)
        dense_points = qdrant_client.search(
            vector=effective_vector,
            query_filter=acl_filter,
            limit=dense_limit,
        )

    # 3. Fetch full-text lexical candidates for hybrid or keyword modes
    keyword_points = []
    if eff_mode in ("hybrid", "keyword"):
        keywords = extract_keywords(effective_lex_query, max_terms=8)
        if keywords:
            try:
                kw_limit = max(top_k * 3, 20)
                keyword_points = qdrant_client.keyword_search(
                    keywords=keywords,
                    query_filter=acl_filter,
                    limit=kw_limit,
                )
            except Exception as exc:
                logger.debug("Keyword search unavailable, falling back gracefully: %s", exc)
                keyword_points = []

    # 4. Fuse / rank candidates and map to RetrievedChunk
    ranked = fuse_hybrid_results(
        dense_points=dense_points,
        keyword_points=keyword_points,
        query=effective_lex_query,
        top_k=top_k,
        mode=eff_mode,
    )

    chunks: list[RetrievedChunk] = []
    for entry in ranked:
        point = entry.point
        payload = point.payload or {}
        chunks.append(
            RetrievedChunk(
                chunk_id=entry.chunk_id,
                doc_id=str(payload.get("doc_id", "")),
                filename=str(payload.get("filename", "")),
                page=payload.get("page"),
                text=str(payload.get("text", "")),
                score=float(entry.score),
                injection_risk=str(payload.get("injection_risk", "low")),
                visibility=str(payload.get("visibility", "tenant")),
                allowed_roles=list(payload.get("allowed_roles") or []),
                allowed_users=list(payload.get("allowed_users") or []),
                match_type=entry.match_type,
                dense_score=entry.dense_score,
                bm25_score=entry.bm25_score,
                matched_terms=entry.matched_terms,
            )
        )

    logger.info(
        "retrieval completed tenant=%s mode=%s top_k=%d returned=%d",
        ctx.tenant_id,
        eff_mode,
        top_k,
        len(chunks),
    )
    return chunks
