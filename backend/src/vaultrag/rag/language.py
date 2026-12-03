"""Multilingual Hindi & Hinglish utilities for VaultRAG.

Provides:
- Devanagari script and Romanized Hinglish detection
- Response language resolution (``auto`` | ``en`` | ``hi``)
- Devanagari numeral normalization (``०-९`` -> ``0-9``)
- Optional cross-lingual query translation (Hindi/Hinglish -> English bridge keywords)
- Localized abstain / guardrail messages in Hindi
"""

from __future__ import annotations

import json
import logging
import re

from vaultrag.clients import gemini as gemini_client

logger = logging.getLogger(__name__)

VALID_LANGUAGES = frozenset({"auto", "en", "hi"})

_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
_DEVANAGARI_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")

# Unambiguous Romanized Hindi (Hinglish) words for auto-detection
_HINGLISH_MARKERS = frozenset(
    {
        "kya",
        "kaise",
        "kitna",
        "kitne",
        "kitni",
        "kahan",
        "kab",
        "kyu",
        "kyon",
        "kyunki",
        "kaun",
        "chhutti",
        "chutti",
        "niyam",
        "batao",
        "bataiye",
        "bataye",
        "samjhao",
        "samjhaiye",
        "hain",
        "nahi",
        "nahin",
        "milega",
        "milegi",
        "milte",
        "milti",
        "chahiye",
        "sakta",
        "sakti",
        "mein",
        "ke",
        "ki",
        "hai",
        "aur",
        "humara",
        "hamara",
        "hamari",
        "unka",
        "dastavez",
        "jankari",
        "jaankari",
        "karmchari",
    }
)

_ABSTAIN_HI = "आपकी पहुँच वाले दस्तावेज़ों में मुझे यह जानकारी नहीं मिली।"

_BRIDGE_SYSTEM_PROMPT = (
    "You translate Hindi or Hinglish (Romanized Hindi) enterprise search queries into "
    "concise English search queries so keyword and vector retrieval can match English "
    "documents. Preserve policy codes, acronyms, numbers, and identifiers verbatim. "
    'Respond strictly with JSON: {"english_query": "..."}.'
)


def contains_devanagari(text: str) -> bool:
    """Return True if *text* contains any Devanagari Unicode characters."""
    return bool(text and _DEVANAGARI_RE.search(text))


def normalize_devanagari_digits(text: str) -> str:
    """Convert Devanagari digits (०-९) to ASCII digits (0-9)."""
    return text.translate(_DEVANAGARI_DIGITS) if text else ""


def is_hinglish(text: str) -> bool:
    """Heuristically detect Romanized Hindi (Hinglish) text without false-triggering English."""
    if not text or contains_devanagari(text):
        return False
    words = re.findall(r"[a-zA-Z]+", text.lower())
    if len(words) < 2:
        return False
    hits = {w for w in words if w in _HINGLISH_MARKERS}
    # Require >= 2 Hinglish markers or 1 strong interrogative/verb alongside short query
    strong_markers = hits - {"ke", "ki", "hai", "aur", "mein"}
    return len(hits) >= 2 or (len(strong_markers) >= 1 and len(words) <= 6)


def detect_language(text: str) -> str:
    """Detect whether *text* is Hindi (Devanagari or Hinglish) or English."""
    if contains_devanagari(text) or is_hinglish(text):
        return "hi"
    return "en"


def normalize_language_pref(lang: str | None, default: str = "auto") -> str:
    """Validate requested language preference ('auto', 'en', or 'hi')."""
    if not lang:
        return default
    cleaned = str(lang).strip().lower()
    if cleaned in VALID_LANGUAGES:
        return cleaned
    return default


def resolve_response_language(
    question: str,
    requested_language: str | None = None,
    *,
    multilingual_enabled: bool = True,
) -> str:
    """Resolve concrete response language ('en' or 'hi') from preference and query text."""
    if not multilingual_enabled:
        return "en"
    pref = normalize_language_pref(requested_language, default="auto")
    if pref in ("en", "hi"):
        return pref
    return detect_language(question)


def get_abstain_message(language: str = "en") -> str:
    """Return localized insufficient-context abstain message."""
    if language == "hi":
        return _ABSTAIN_HI
    return "I could not find this in the documents you can access."


def translate_query_to_english(question: str) -> tuple[str, int]:
    """Translate Hindi/Hinglish *question* into an English search query bridge.

    Returns (english_query, tokens_used). Falls back to original question on failure.
    """
    if not question.strip():
        return question, 0
    try:
        gen_res = gemini_client.generate_json(
            system_prompt=_BRIDGE_SYSTEM_PROMPT,
            user_prompt=f"Query: {question}",
        )
        raw_text = str(gen_res.text if hasattr(gen_res, "text") else gen_res).strip()
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_text, flags=re.MULTILINE).strip()
        data = json.loads(cleaned)
        translated = str(data.get("english_query", "")).strip()
        tokens = (getattr(gen_res, "input_tokens", 0) or 0) + (
            getattr(gen_res, "output_tokens", 0) or 0
        )
        return (translated or question), int(tokens)
    except Exception as exc:
        logger.debug("Query translation fallback to original text: %s", exc)
        return question, 0
