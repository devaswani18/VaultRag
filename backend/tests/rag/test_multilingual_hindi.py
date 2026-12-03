"""Tests for Multilingual Hindi & Hinglish RAG (detection, bridge, generation, and faithfulness)."""

from __future__ import annotations

from unittest.mock import MagicMock, patch

from vaultrag.context import RequestContext, Role
from vaultrag.rag.faithfulness import check as check_faithfulness
from vaultrag.rag.generate import AnswerResult
from vaultrag.rag.generate import answer as generate_answer
from vaultrag.rag.language import (
    contains_devanagari,
    detect_language,
    get_abstain_message,
    is_hinglish,
    normalize_devanagari_digits,
    resolve_response_language,
    translate_query_to_english,
)
from vaultrag.rag.query_service import execute_query
from vaultrag.rag.retrieve import RetrievedChunk
from vaultrag.rag.semantic_cache import compute_scope_key


def _make_ctx(tenant_id: str = "acme") -> RequestContext:
    return RequestContext(
        tenant_id=tenant_id,
        user_id="usr-hindi-1",
        roles=frozenset([Role.employee]),
        request_id="req-hi-001",
    )


def test_hindi_and_hinglish_detection() -> None:
    assert contains_devanagari("छुट्टी नीति क्या है?") is True
    assert contains_devanagari("Leave policy?") is False

    assert is_hinglish("employees ko kitne din ki chhutti milti hai?") is True
    assert is_hinglish("What are the annual leave entitlements?") is False

    assert detect_language("छुट्टी नीति बताइए") == "hi"
    assert detect_language("annual leave kya hai?") == "hi"
    assert detect_language("What is the leave policy?") == "en"

    assert resolve_response_language("छुट्टी क्या है?", "auto") == "hi"
    assert resolve_response_language("Leave policy?", "hi") == "hi"
    assert resolve_response_language("छुट्टी क्या है?", "en") == "en"
    assert resolve_response_language("छुट्टी क्या है?", "hi", multilingual_enabled=False) == "en"


def test_devanagari_digit_normalization_and_same_script_faithfulness() -> None:
    assert normalize_devanagari_digits("२० दिन की छुट्टी") == "20 दिन की छुट्टी"

    hi_chunk = RetrievedChunk(
        chunk_id="c-hi-1",
        doc_id="doc-hi",
        filename="policy_hi.pdf",
        page=1,
        text="पूर्णकालिक कर्मचारियों को वर्ष में 20 दिन की वार्षिक छुट्टी मिलती है।",
        score=0.92,
    )
    ok_segments = [
        {"text": "कर्मचारियों को वर्ष में २० दिन की वार्षिक छुट्टी मिलती है।", "citations": ["c-hi-1"]}
    ]
    res_ok = check_faithfulness(ok_segments, [hi_chunk])
    assert res_ok.score == 1.0

    # Numeric mismatch caught even in Devanagari digits (30 != 20)
    bad_num_segments = [
        {"text": "कर्मचारियों को वर्ष में ३० दिन की वार्षिक छुट्टी मिलती है।", "citations": ["c-hi-1"]}
    ]
    res_bad = check_faithfulness(bad_num_segments, [hi_chunk])
    assert res_bad.score == 0.0
    assert "numeric_date_mismatch" in res_bad.per_segment[0]["reasons"]


def test_cross_lingual_faithfulness_evaluates_hindi_against_english_chunks() -> None:
    en_chunk = RetrievedChunk(
        chunk_id="c-en-1",
        doc_id="doc-en",
        filename="handbook.pdf",
        page=2,
        text="Full-time employees receive 20 days of annual paid leave each year.",
        score=0.91,
    )
    hi_segments = [
        {"text": "कर्मचारियों को हर साल 20 दिन की सवैतनिक छुट्टी मिलती है।", "citations": ["c-en-1"]}
    ]

    allow_judge = MagicMock()
    allow_judge.evaluate.return_value = True
    res_supported = check_faithfulness(hi_segments, [en_chunk], judge=allow_judge)
    assert res_supported.score == 1.0
    allow_judge.evaluate.assert_called_once()

    deny_judge = MagicMock()
    deny_judge.evaluate.return_value = False
    res_unsupported = check_faithfulness(hi_segments, [en_chunk], judge=deny_judge)
    assert res_unsupported.score == 0.0
    assert "cross_lingual_unsupported" in res_unsupported.per_segment[0]["reasons"]


def test_generate_answer_includes_hindi_directive_and_localized_abstain() -> None:
    chunk = RetrievedChunk(
        chunk_id="c1",
        doc_id="d1",
        filename="hr.pdf",
        page=1,
        text="Annual leave is 20 days.",
        score=0.9,
    )
    with patch(
        "vaultrag.rag.generate.gemini_client.generate_json",
        return_value='{"segments": [{"text": "वार्षिक छुट्टी 20 दिन है।", "citations": ["c1"]}]}',
    ) as mock_gen:
        res = generate_answer("छुट्टी कितनी है?", [chunk], response_language="hi")

    assert "वार्षिक छुट्टी 20 दिन है।" in res.answer
    sys_prompt = mock_gen.call_args.kwargs["system_prompt"]
    assert "Hindi (Devanagari script)" in sys_prompt

    # Explicit English directive even when question is written in Hindi
    with patch(
        "vaultrag.rag.generate.gemini_client.generate_json",
        return_value='{"segments": [{"text": "Annual leave is 20 days.", "citations": ["c1"]}]}',
    ) as mock_en:
        res_en = generate_answer("छुट्टी कितनी है?", [chunk], response_language="en")
    assert "Annual leave is 20 days." in res_en.answer
    assert "strictly in clear English" in mock_en.call_args.kwargs["system_prompt"]

    # Localized abstain on invalid JSON failure
    with patch("vaultrag.rag.generate.gemini_client.generate_json", return_value="not-json"):
        res_fail = generate_answer("छुट्टी कितनी है?", [chunk], response_language="hi")
    assert res_fail.invalid is True
    assert res_fail.answer == get_abstain_message("hi")


def test_semantic_cache_isolates_hindi_and_english_scopes() -> None:
    ctx = _make_ctx()
    assert compute_scope_key(ctx, language="en") != compute_scope_key(ctx, language="hi")


def test_translate_query_to_english_parses_json() -> None:
    with patch(
        "vaultrag.rag.language.gemini_client.generate_json",
        return_value=MagicMock(
            text='{"english_query": "annual leave policy POL-2026"}',
            input_tokens=15,
            output_tokens=10,
        ),
    ):
        translated, tokens = translate_query_to_english("छुट्टी नीति POL-2026 क्या है?")
    assert translated == "annual leave policy POL-2026"
    assert tokens == 25


def test_execute_query_hindi_end_to_end_bridges_and_verifies() -> None:
    ctx = _make_ctx()
    chunk = RetrievedChunk(
        chunk_id="c-en-1",
        doc_id="doc-1",
        filename="leave.pdf",
        page=1,
        text="Employees receive 20 days of annual leave.",
        score=0.88,
        match_type="hybrid",
    )

    mock_repo = MagicMock()
    mock_repo.return_value.get.return_value = {
        "tenant_id": "acme",
        "settings": {"multilingual_enabled": True, "cache_enabled": False},
    }
    mock_retrieve = MagicMock(return_value=[chunk])
    mock_generate = MagicMock(
        return_value=AnswerResult(
            answer="कर्मचारियों को 20 दिन की वार्षिक छुट्टी मिलती है।",
            segments=[
                {
                    "text": "कर्मचारियों को 20 दिन की वार्षिक छुट्टी मिलती है।",
                    "citations": ["c-en-1"],
                }
            ],
            citations=["c-en-1"],
            canary="vr-canary",
        )
    )

    with (
        patch("vaultrag.rag.query_service.gemini_client.embed_texts", return_value=[[0.1] * 768]),
        patch(
            "vaultrag.rag.query_service.translate_query_to_english",
            return_value=("employees annual leave days", 20),
        ),
        patch("vaultrag.rag.faithfulness.GeminiLLMJudge.evaluate", return_value=True),
    ):
        resp = execute_query(
            ctx,
            "कर्मचारियों को कितने दिन की छुट्टी मिलती है?",
            language="hi",
            retrieve_fn=mock_retrieve,
            generate_fn=mock_generate,
            tenant_repo_cls=mock_repo,
        )

    assert resp["language"] == "hi"
    assert resp["trust"]["grounded"] is True
    assert resp["trust"]["score"] == 1.0
    assert "20 दिन" in resp["answer"]
    assert "employees annual leave days" in mock_retrieve.call_args.kwargs["lexical_query"]
    assert mock_generate.call_args.kwargs["response_language"] == "hi"
