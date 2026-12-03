"""Hybrid Search module: Multilingual tokenization, Okapi BM25, and Reciprocal Rank Fusion (RRF).

Combines dense semantic retrieval from Qdrant with exact lexical / BM25 matching across
English prose, hyphenated policy/error codes (e.g., ``POL-2026``), and Devanagari (Hindi) terms.
"""

from __future__ import annotations

import math
import re
import unicodedata
from dataclasses import dataclass, field
from typing import Any

# Matches alphanumeric tokens (including internal hyphens/dots/underscores like POL-2026-04)
# OR Devanagari Unicode character sequences (including combining matras/nukta/halant).
_TOKEN_RE = re.compile(
    r"[\u0900-\u097F]+|[a-zA-Z0-9]+(?:[-_.][a-zA-Z0-9]+)*",
    re.UNICODE,
)

# Common English + Hindi stopwords excluded from keyword expansion & BM25 noise
STOPWORDS: frozenset[str] = frozenset(
    {
        # English
        "a",
        "an",
        "and",
        "are",
        "as",
        "at",
        "be",
        "been",
        "being",
        "but",
        "by",
        "can",
        "could",
        "did",
        "do",
        "does",
        "for",
        "from",
        "had",
        "has",
        "have",
        "how",
        "i",
        "if",
        "in",
        "into",
        "is",
        "it",
        "its",
        "may",
        "might",
        "more",
        "most",
        "not",
        "of",
        "on",
        "or",
        "our",
        "out",
        "should",
        "so",
        "some",
        "such",
        "than",
        "that",
        "the",
        "their",
        "them",
        "then",
        "there",
        "these",
        "they",
        "this",
        "those",
        "through",
        "to",
        "was",
        "we",
        "were",
        "what",
        "when",
        "where",
        "which",
        "who",
        "why",
        "will",
        "with",
        "would",
        "you",
        "your",
        # Hindi (Devanagari)
        "और",
        "का",
        "की",
        "के",
        "को",
        "क्या",
        "क्यों",
        "कहाँ",
        "कब",
        "कैसे",
        "किस",
        "किसी",
        "था",
        "थी",
        "थे",
        "नहीं",
        "पर",
        "भी",
        "में",
        "यह",
        "ये",
        "रहा",
        "रही",
        "रहे",
        "लिए",
        "वह",
        "वे",
        "से",
        "हैं",
        "है",
        "हो",
        "होगा",
        "होती",
        "होते",
        "हूँ",
        "एक",
        "इस",
        "उस",
        "आप",
        "हम",
    }
)

_VALID_SEARCH_MODES = frozenset({"hybrid", "semantic", "keyword"})


def normalize_search_mode(mode: str | None, default: str = "hybrid") -> str:
    """Validate and normalize retrieval mode."""
    if not mode:
        return default
    cleaned = str(mode).strip().lower()
    if cleaned in _VALID_SEARCH_MODES:
        return cleaned
    return default


def _normalize_token(token: str) -> str:
    """Normalize a single token (NFC + lowercase + light plural normalization for English)."""
    norm = unicodedata.normalize("NFC", token).lower().strip("-_.")
    if norm.isascii() and len(norm) > 4 and norm.isalpha():
        if norm.endswith("ies"):
            return f"{norm[:-3]}y"
        if norm.endswith("s") and not norm.endswith(("ss", "us", "is")):
            return norm[:-1]
    return norm


def tokenize(text: str, *, remove_stopwords: bool = True) -> list[str]:
    """Extract normalized terms from English prose, policy IDs, and Devanagari text."""
    if not text:
        return []
    raw_tokens = _TOKEN_RE.findall(unicodedata.normalize("NFC", text))
    result: list[str] = []
    for raw in raw_tokens:
        low = raw.lower().strip("-_.")
        if not low:
            continue
        if remove_stopwords and low in STOPWORDS:
            continue
        norm = _normalize_token(raw)
        if not norm or (remove_stopwords and norm in STOPWORDS):
            continue
        result.append(norm)
    return result


def extract_keywords(query: str, max_terms: int = 8) -> list[str]:
    """Extract informative deduplicated keywords from a query for Qdrant full-text lookup."""
    if not query:
        return []
    raw_tokens = _TOKEN_RE.findall(unicodedata.normalize("NFC", query))
    seen: set[str] = set()
    keywords: list[str] = []
    for raw in raw_tokens:
        clean = raw.strip("-_.")
        low = clean.lower()
        if not clean or low in STOPWORDS:
            continue
        if len(clean) < 2 and not clean.isdigit():
            continue
        if low not in seen:
            seen.add(low)
            keywords.append(clean)
        if len(keywords) >= max_terms:
            break
    return keywords


def _is_identifier_token(raw_token: str) -> bool:
    """Detect exact codes, numbers, acronyms, or hyphenated IDs deserving lexical priority."""
    return any(ch.isdigit() for ch in raw_token) or "-" in raw_token or "_" in raw_token


@dataclass
class HybridRankEntry:
    """Scored candidate produced by hybrid fusion."""

    point: Any
    chunk_id: str
    score: float
    dense_score: float
    bm25_score: float
    rrf_score: float
    match_type: str
    matched_terms: list[str] = field(default_factory=list)


def compute_bm25_scores(
    query: str,
    documents: list[str],
    *,
    k1: float = 1.5,
    b: float = 0.75,
) -> tuple[list[float], list[list[str]]]:
    """Compute Okapi BM25 scores and matched terms for *documents* against *query*."""
    n_docs = len(documents)
    if n_docs == 0:
        return [], []

    raw_query_tokens = _TOKEN_RE.findall(unicodedata.normalize("NFC", query or ""))
    query_terms: list[tuple[str, float]] = []
    seen_q: set[str] = set()
    for raw_t in raw_query_tokens:
        low = raw_t.lower().strip("-_.")
        if not low or low in STOPWORDS:
            continue
        norm = _normalize_token(raw_t)
        if not norm or norm in STOPWORDS or norm in seen_q:
            continue
        seen_q.add(norm)
        weight = 1.5 if _is_identifier_token(raw_t) else 1.0
        query_terms.append((norm, weight))

    if not query_terms:
        return [0.0] * n_docs, [[] for _ in documents]

    docs_tokens = [tokenize(doc, remove_stopwords=True) for doc in documents]
    doc_lens = [len(toks) for toks in docs_tokens]
    avgdl = sum(doc_lens) / max(1, n_docs)

    # Document frequency across candidate pool
    term_df: dict[str, int] = {}
    for q_term, _ in query_terms:
        df = 0
        for toks in docs_tokens:
            if q_term in toks:
                df += 1
        term_df[q_term] = df

    scores: list[float] = []
    matched_per_doc: list[list[str]] = []

    for doc_idx, toks in enumerate(docs_tokens):
        dl = doc_lens[doc_idx]
        if dl == 0:
            scores.append(0.0)
            matched_per_doc.append([])
            continue

        tf_map: dict[str, int] = {}
        for tok in toks:
            tf_map[tok] = tf_map.get(tok, 0) + 1

        score = 0.0
        matched: list[str] = []
        norm_len = 1.0 - b + b * (dl / max(1.0, avgdl))

        for q_term, term_weight in query_terms:
            tf = tf_map.get(q_term, 0)
            if tf <= 0:
                continue
            df = term_df.get(q_term, 0)
            idf = math.log((n_docs - df + 0.5) / (df + 0.5) + 1.0)
            tf_sat = (tf * (k1 + 1.0)) / (tf + k1 * norm_len)
            score += idf * tf_sat * term_weight
            matched.append(q_term)

        scores.append(score)
        matched_per_doc.append(matched)

    return scores, matched_per_doc


def _point_chunk_id(point: Any) -> str:
    payload = getattr(point, "payload", None) or {}
    if payload.get("chunk_id"):
        return str(payload["chunk_id"])
    return str(getattr(point, "id", ""))


def fuse_hybrid_results(
    dense_points: list[Any],
    keyword_points: list[Any],
    query: str,
    *,
    top_k: int = 6,
    mode: str = "hybrid",
    rrf_k: int = 60,
    dense_weight: float = 0.6,
    bm25_weight: float = 0.4,
) -> list[HybridRankEntry]:
    """Fuse dense vector points and keyword points via BM25 + Reciprocal Rank Fusion."""
    eff_mode = normalize_search_mode(mode, default="hybrid")

    # Preserve insertion/dense order while deduplicating by chunk_id
    ordered_ids: list[str] = []
    point_by_id: dict[str, Any] = {}
    dense_score_by_id: dict[str, float] = {}
    dense_rank_by_id: dict[str, int] = {}

    for rank_idx, pt in enumerate(dense_points, start=1):
        cid = _point_chunk_id(pt)
        if cid not in point_by_id:
            ordered_ids.append(cid)
            point_by_id[cid] = pt
            dense_score_by_id[cid] = float(getattr(pt, "score", 0.0) or 0.0)
            dense_rank_by_id[cid] = rank_idx

    if eff_mode == "semantic":
        semantic_entries: list[HybridRankEntry] = []
        for cid in ordered_ids[:top_k]:
            pt = point_by_id[cid]
            d_score = dense_score_by_id[cid]
            semantic_entries.append(
                HybridRankEntry(
                    point=pt,
                    chunk_id=cid,
                    score=d_score,
                    dense_score=d_score,
                    bm25_score=0.0,
                    rrf_score=0.0,
                    match_type="semantic",
                    matched_terms=[],
                )
            )
        return semantic_entries

    for pt in keyword_points:
        cid = _point_chunk_id(pt)
        if cid not in point_by_id:
            ordered_ids.append(cid)
            point_by_id[cid] = pt
            dense_score_by_id[cid] = 0.0

    if not ordered_ids:
        return []

    texts = [
        str((getattr(point_by_id[cid], "payload", None) or {}).get("text", ""))
        for cid in ordered_ids
    ]
    bm25_list, matched_list = compute_bm25_scores(query, texts)
    bm25_by_id = {cid: bm25_list[i] for i, cid in enumerate(ordered_ids)}
    matched_by_id = {cid: matched_list[i] for i, cid in enumerate(ordered_ids)}

    query_term_count = max(1, len(set(tokenize(query, remove_stopwords=True))))
    max_bm25 = max(bm25_list, default=0.0)

    # Sort positive BM25 hits to assign lexical ranks (1..M)
    positive_bm25_ids = [cid for cid in ordered_ids if bm25_by_id[cid] > 0.0]
    positive_bm25_ids.sort(key=lambda cid: bm25_by_id[cid], reverse=True)
    bm25_rank_by_id = {cid: idx for idx, cid in enumerate(positive_bm25_ids, start=1)}

    if eff_mode == "keyword":
        entries: list[HybridRankEntry] = []
        for cid in positive_bm25_ids[:top_k]:
            bm25_val = bm25_by_id[cid]
            matched = matched_by_id[cid]
            coverage = len(matched) / query_term_count
            bm25_norm = (bm25_val / max_bm25) if max_bm25 > 0 else 0.0
            # Calibrated lexical confidence [0.40 .. 0.96] compatible with min_retrieval_score gates
            calibrated = round(min(0.96, 0.36 + 0.30 * coverage + 0.30 * bm25_norm), 4)
            entries.append(
                HybridRankEntry(
                    point=point_by_id[cid],
                    chunk_id=cid,
                    score=calibrated,
                    dense_score=dense_score_by_id.get(cid, 0.0),
                    bm25_score=round(bm25_val, 4),
                    rrf_score=round(1.0 / (rrf_k + bm25_rank_by_id[cid]), 6),
                    match_type="keyword",
                    matched_terms=matched,
                )
            )
        return entries

    # Hybrid RRF fusion
    entries = []
    for cid in ordered_ids:
        d_rank = dense_rank_by_id.get(cid)
        b_rank = bm25_rank_by_id.get(cid)
        d_score = dense_score_by_id.get(cid, 0.0)
        b_score = bm25_by_id.get(cid, 0.0)
        matched = matched_by_id.get(cid, [])

        rrf = 0.0
        if d_rank is not None:
            rrf += dense_weight / (rrf_k + d_rank)
        if b_rank is not None:
            rrf += bm25_weight / (rrf_k + b_rank)

        if d_rank is not None and b_rank is not None:
            match_type = "hybrid"
        elif b_rank is not None:
            match_type = "keyword"
        else:
            match_type = "semantic"

        # Preserve dense similarity when dense found it; elevate keyword-rescued chunks cleanly
        if b_score > 0.0 and max_bm25 > 0.0:
            coverage = len(matched) / query_term_count
            bm25_norm = b_score / max_bm25
            lexical_conf = min(0.95, 0.38 + 0.27 * coverage + 0.25 * bm25_norm)
            final_score = max(d_score, lexical_conf)
        else:
            final_score = d_score

        entries.append(
            HybridRankEntry(
                point=point_by_id[cid],
                chunk_id=cid,
                score=round(float(final_score), 6),
                dense_score=d_score,
                bm25_score=round(b_score, 4),
                rrf_score=round(rrf, 6),
                match_type=match_type,
                matched_terms=matched,
            )
        )

    # Sort descending by RRF score, tie-breaking by higher calibrated score then earlier dense rank
    entries.sort(
        key=lambda e: (
            e.rrf_score,
            e.score,
            -(dense_rank_by_id.get(e.chunk_id, 10_000)),
        ),
        reverse=True,
    )
    return entries[:top_k]
