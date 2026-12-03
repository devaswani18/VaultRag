"""Unit and integration tests for Hybrid Search (BM25 + Dense Vector RRF + Qdrant keyword lookup)."""

from __future__ import annotations

import uuid
from unittest.mock import patch

import pytest
from qdrant_client import QdrantClient, models

from vaultrag.clients.qdrant import keyword_search, set_client
from vaultrag.context import RequestContext, Role
from vaultrag.rag.hybrid import (
    compute_bm25_scores,
    extract_keywords,
    fuse_hybrid_results,
    tokenize,
)
from vaultrag.rag.retrieve import retrieve

COLLECTION_NAME = "vaultrag_chunks"
VECTOR_DIM = 768


def _make_ctx(
    tenant_id: str = "acme",
    user_id: str = "usr-1",
    role: Role = Role.employee,
) -> RequestContext:
    return RequestContext(
        tenant_id=tenant_id,
        user_id=user_id,
        roles=frozenset([role]),
        request_id="req-hybrid-test",
    )


def test_tokenize_supports_codes_and_hindi() -> None:
    tokens = tokenize("Policy POL-2026-04 covers annual leaves and छुट्टी नियम")
    assert "pol-2026-04" in tokens
    assert "leave" in tokens
    assert "छुट्टी" in tokens
    assert "नियम" in tokens


def test_extract_keywords_deduplicates_and_strips_stopwords() -> None:
    kws = extract_keywords("What is the POL-2026 rule for POL-2026 and का नियम?")
    low = [k.lower() for k in kws]
    assert "pol-2026" in low
    assert low.count("pol-2026") == 1
    assert "what" not in low
    assert "का" not in low
    assert "नियम" in low


def test_bm25_prioritizes_exact_identifier_match() -> None:
    docs = [
        "General handbook overview of office attendance and cafeteria hours.",
        "Directive POL-2026 establishes mandatory MFA rotation every 90 days.",
        "Annual leave policy allows 20 paid days off per year.",
    ]
    scores, matched = compute_bm25_scores("What does POL-2026 require?", docs)
    assert scores[1] > scores[0]
    assert scores[1] > scores[2]
    assert "pol-2026" in matched[1]


def test_fuse_hybrid_results_rrf_rescues_keyword_hit() -> None:
    p1 = models.ScoredPoint(
        id="c1",
        version=0,
        score=0.72,
        payload={"chunk_id": "c1", "text": "General office conduct guidelines."},
        vector=None,
    )
    p2 = models.ScoredPoint(
        id="c2",
        version=0,
        score=0.45,
        payload={"chunk_id": "c2", "text": "Code HR-404 grants 12 emergency leave days."},
        vector=None,
    )
    p3 = models.ScoredPoint(
        id="c3",
        version=0,
        score=0.0,
        payload={"chunk_id": "c3", "text": "Notice Code HR-404 overrides prior circulars."},
        vector=None,
    )

    fused = fuse_hybrid_results(
        dense_points=[p1, p2],
        keyword_points=[p2, p3],
        query="Code HR-404",
        top_k=3,
        mode="hybrid",
    )
    assert fused[0].chunk_id == "c2"
    assert fused[0].match_type == "hybrid"
    assert any(e.chunk_id == "c3" and e.match_type == "keyword" for e in fused)


def test_keyword_search_enforces_tenant_isolation() -> None:
    mem = QdrantClient(":memory:")
    mem.create_collection(
        collection_name=COLLECTION_NAME,
        vectors_config=models.VectorParams(size=4, distance=models.Distance.COSINE),
    )
    mem.upsert(
        collection_name=COLLECTION_NAME,
        points=[
            models.PointStruct(
                id=str(uuid.uuid4()),
                vector=[0.1, 0.0, 0.0, 0.0],
                payload={
                    "tenant_id": "tenant-a",
                    "doc_id": "d-a",
                    "visibility": "tenant",
                    "text": "Secret code ALPHA-99 belongs to tenant A.",
                },
            ),
            models.PointStruct(
                id=str(uuid.uuid4()),
                vector=[0.1, 0.0, 0.0, 0.0],
                payload={
                    "tenant_id": "tenant-b",
                    "doc_id": "d-b",
                    "visibility": "tenant",
                    "text": "Secret code ALPHA-99 belongs to tenant B.",
                },
            ),
        ],
    )
    set_client(mem)
    try:
        with pytest.raises(ValueError, match="tenant_id"):
            keyword_search(["ALPHA-99"], models.Filter(must=[]))

        filt_a = models.Filter(
            must=[models.FieldCondition(key="tenant_id", match=models.MatchValue(value="tenant-a"))]
        )
        hits_a = keyword_search(["ALPHA-99"], filt_a)
        assert len(hits_a) == 1
        assert hits_a[0].payload["tenant_id"] == "tenant-a"
    finally:
        set_client(None)


def test_retrieve_hybrid_end_to_end_rescues_orthogonal_keyword_chunk() -> None:
    mem = QdrantClient(":memory:")
    mem.create_collection(
        collection_name=COLLECTION_NAME,
        vectors_config=models.VectorParams(size=VECTOR_DIM, distance=models.Distance.COSINE),
    )

    q_vec = [1.0] + [0.0] * (VECTOR_DIM - 1)
    # Chunk A: moderate semantic similarity but lacks exact identifier
    vec_a = [0.6, 0.8] + [0.0] * (VECTOR_DIM - 2)
    # Chunk B: orthogonal vector (~0 cosine) but contains exact identifier SEC-7781
    vec_b = [0.0, 1.0] + [0.0] * (VECTOR_DIM - 2)

    mem.upsert(
        collection_name=COLLECTION_NAME,
        points=[
            models.PointStruct(
                id=str(uuid.uuid5(uuid.NAMESPACE_DNS, "chunk-semantic")),
                vector=vec_a,
                payload={
                    "chunk_id": "chunk-semantic",
                    "tenant_id": "acme",
                    "doc_id": "doc-1",
                    "filename": "general.pdf",
                    "page": 1,
                    "visibility": "tenant",
                    "allowed_roles": [],
                    "allowed_users": [],
                    "owner_user_id": "owner-1",
                    "text": "General compliance manual for enterprise users.",
                },
            ),
            models.PointStruct(
                id=str(uuid.uuid5(uuid.NAMESPACE_DNS, "chunk-exact")),
                vector=vec_b,
                payload={
                    "chunk_id": "chunk-exact",
                    "tenant_id": "acme",
                    "doc_id": "doc-2",
                    "filename": "bulletin.pdf",
                    "page": 2,
                    "visibility": "tenant",
                    "allowed_roles": [],
                    "allowed_users": [],
                    "owner_user_id": "owner-1",
                    "text": "Bulletin SEC-7781 mandates hardware security keys.",
                },
            ),
        ],
    )

    set_client(mem)
    try:
        ctx = _make_ctx("acme")
        with patch("vaultrag.rag.retrieve.gemini_client.embed_texts", return_value=[q_vec]):
            semantic_only = retrieve(
                ctx, "Explain Bulletin SEC-7781", top_k=1, search_mode="semantic"
            )
            assert semantic_only[0].chunk_id == "chunk-semantic"

            hybrid_chunks = retrieve(
                ctx, "Explain Bulletin SEC-7781", top_k=2, search_mode="hybrid"
            )
            assert any(c.chunk_id == "chunk-exact" for c in hybrid_chunks)
            exact_hit = next(c for c in hybrid_chunks if c.chunk_id == "chunk-exact")
            assert exact_hit.score >= 0.35
            assert exact_hit.match_type in ("keyword", "hybrid")

            keyword_only = retrieve(ctx, "Bulletin SEC-7781", top_k=2, search_mode="keyword")
            assert len(keyword_only) == 1
            assert keyword_only[0].chunk_id == "chunk-exact"
            assert keyword_only[0].match_type == "keyword"
    finally:
        set_client(None)


def test_policies_api_accepts_hybrid_search_toggle() -> None:
    from fastapi.testclient import TestClient

    from vaultrag.api.app import create_app
    from vaultrag.auth.dependencies import clear_tenant_cache
    from vaultrag.auth.jwt_verifier import Claims

    clear_tenant_cache()
    app = create_app()
    client = TestClient(app, raise_server_exceptions=False)
    claims = Claims(
        sub="usr-admin",
        email="admin@acme.example.com",
        tenant_id="acme",
        roles=frozenset([Role.admin]),
        token_use="id",
        raw_claims={"exp": 1800000000, "iat": 1700000000, "iss": "test", "aud": "test"},
    )
    with (
        patch("vaultrag.auth.dependencies.verify_id_token", return_value=claims),
        patch("vaultrag.auth.dependencies.TenantRepo") as mock_auth_repo,
        patch("vaultrag.admin.policies.TenantRepo") as mock_pol_repo,
        patch("vaultrag.admin.policies.append_event"),
    ):
        mock_auth_repo.return_value.get.return_value = {"status": "ACTIVE"}
        mock_pol_repo.return_value.update_settings.return_value = {
            "hybrid_search_enabled": False,
            "settings_version": 2,
        }
        resp = client.patch(
            "/admin/policies",
            json={"hybrid_search_enabled": False},
            headers={"Authorization": "Bearer admin.tok"},
        )
        assert resp.status_code == 200
        assert resp.json()["hybrid_search_enabled"] is False
    clear_tenant_cache()
