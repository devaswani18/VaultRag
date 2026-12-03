"""Tests for voice question transcription (`gemini.transcribe_audio` & `POST /query/transcribe`)."""

from __future__ import annotations

import base64
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from vaultrag.api.app import create_app
from vaultrag.auth.dependencies import clear_tenant_cache
from vaultrag.auth.jwt_verifier import Claims
from vaultrag.clients.gemini import transcribe_audio
from vaultrag.context import Role


def _mock_claims(tenant_id: str = "acme") -> Claims:
    return Claims(
        sub="usr-voice-1",
        email="voice@acme.example.com",
        tenant_id=tenant_id,
        roles=frozenset([Role.employee]),
        token_use="id",
        raw_claims={"exp": 1800000000, "iat": 1700000000, "iss": "test", "aud": "test"},
    )


def test_transcribe_audio_parses_hindi_and_english_json() -> None:
    fake_response = MagicMock()
    fake_response.text = (
        '```json\n{"transcript": "कर्मचारियों की छुट्टी नीति क्या है?", "detected_language": "hi"}\n```'
    )
    fake_client = MagicMock()
    fake_client.models.generate_content.return_value = fake_response

    with (
        patch("vaultrag.clients.gemini.get_client", return_value=fake_client),
        patch("vaultrag.clients.gemini.get_rate_limiter") as mock_rl,
    ):
        mock_rl.return_value.acquire.return_value = 0.0
        res = transcribe_audio(b"fake-webm-bytes", mime_type="audio/webm", language_hint="hi")

    assert res["transcript"] == "कर्मचारियों की छुट्टी नीति क्या है?"
    assert res["detected_language"] == "hi"
    fake_client.models.generate_content.assert_called_once()


def test_transcribe_endpoint_requires_auth() -> None:
    app = create_app()
    client = TestClient(app, raise_server_exceptions=False)
    b64 = base64.b64encode(b"audio-bytes").decode()
    resp = client.post("/query/transcribe", json={"audio_base64": b64, "mime_type": "audio/webm"})
    assert resp.status_code == 401


def test_transcribe_endpoint_validates_mime_and_redacts_pii() -> None:
    clear_tenant_cache()
    app = create_app()
    client = TestClient(app, raise_server_exceptions=False)
    claims = _mock_claims()
    valid_b64 = base64.b64encode(b"webm-audio-data").decode()

    with (
        patch("vaultrag.auth.dependencies.verify_id_token", return_value=claims),
        patch("vaultrag.auth.dependencies.TenantRepo") as mock_auth_repo,
        patch("vaultrag.api.routers.query.TenantRepo") as mock_query_repo,
        patch(
            "vaultrag.api.routers.query.gemini_client.transcribe_audio",
            return_value={
                "transcript": "My PAN is ABCPB1234F — what is my leave balance?",
                "detected_language": "en",
            },
        ),
    ):
        mock_auth_repo.return_value.get.return_value = {"tenant_id": "acme", "status": "ACTIVE"}
        mock_query_repo.return_value.get.return_value = {
            "tenant_id": "acme",
            "settings": {"pii_mode": "redact"},
        }

        bad_mime = client.post(
            "/query/transcribe",
            json={"audio_base64": valid_b64, "mime_type": "video/mp4"},
            headers={"Authorization": "Bearer tok"},
        )
        assert bad_mime.status_code == 422

        bad_b64 = client.post(
            "/query/transcribe",
            json={"audio_base64": "!!!not-base64!!!", "mime_type": "audio/webm"},
            headers={"Authorization": "Bearer tok"},
        )
        assert bad_b64.status_code == 422

        ok = client.post(
            "/query/transcribe",
            json={
                "audio_base64": f"data:audio/webm;codecs=opus;base64,{valid_b64}",
                "mime_type": "audio/webm;codecs=opus",
                "language_hint": "auto",
            },
            headers={"Authorization": "Bearer tok"},
        )
        assert ok.status_code == 200
        data = ok.json()
        assert data["detected_language"] == "en"
        assert "ABCPB1234F" not in data["transcript"]
        assert "[PAN_REDACTED]" in data["transcript"]
    clear_tenant_cache()
