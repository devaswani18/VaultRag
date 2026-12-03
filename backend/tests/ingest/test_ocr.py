"""Tests for Gemini Vision OCR ingestion (scanned PDFs, PNG/JPEG/WEBP images, and policy toggle)."""

from __future__ import annotations

import io
import json
from typing import Any
from unittest.mock import MagicMock, patch

import pytest
from pypdf import PdfWriter

from vaultrag.clients.dynamo import DocumentStatus
from vaultrag.clients.gemini import ocr_extract_pages
from vaultrag.errors import ValidationFailed
from vaultrag.ingest.handler import process_record
from vaultrag.ingest.parsers import parse_document_with_ocr

PNG_MAGIC = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
JPG_MAGIC = b"\xff\xd8\xff\xe0" + b"\x00" * 64
WEBP_MAGIC = b"RIFF\x24\x00\x00\x00WEBP" + b"\x00" * 64


def _make_blank_pdf_bytes() -> bytes:
    """Create a valid PDF file with an empty page (simulating a scanned image-only PDF)."""
    writer = PdfWriter()
    writer.add_blank_page(width=200, height=200)
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()


def _make_s3_record(bucket: str, key: str) -> dict[str, Any]:
    return {
        "s3": {
            "bucket": {"name": bucket},
            "object": {"key": key, "size": 100},
        }
    }


def test_image_magic_byte_validation() -> None:
    with pytest.raises(ValidationFailed, match="Invalid PNG image"):
        parse_document_with_ocr(b"not-a-png", "png", allow_ocr=True)

    with pytest.raises(ValidationFailed, match="Invalid JPEG image"):
        parse_document_with_ocr(b"not-a-jpg", "jpg", allow_ocr=True)

    with pytest.raises(ValidationFailed, match="Invalid WebP image"):
        parse_document_with_ocr(b"RIFF1234XXXX", "webp", allow_ocr=True)


def test_ocr_disabled_rejects_image_upload() -> None:
    with pytest.raises(ValidationFailed, match="Vision OCR is disabled"):
        parse_document_with_ocr(PNG_MAGIC, "png", allow_ocr=False)


def test_ocr_extract_pages_parses_gemini_json_and_fences() -> None:
    fake_response = MagicMock()
    fake_response.text = (
        '```json\n{"pages": [{"page": 1, "text": "Invoice #INV-902 Total $500"}]}\n```'
    )
    fake_response.usage_metadata = MagicMock(prompt_token_count=120, candidates_token_count=25)

    fake_client = MagicMock()
    fake_client.models.generate_content.return_value = fake_response

    with (
        patch("vaultrag.clients.gemini.get_client", return_value=fake_client),
        patch("vaultrag.clients.gemini.get_rate_limiter") as mock_rl,
    ):
        mock_rl.return_value.acquire.return_value = 0.0
        pages = ocr_extract_pages(PNG_MAGIC, mime_type="image/png")

    assert pages == [(1, "Invoice #INV-902 Total $500")]
    fake_client.models.generate_content.assert_called_once()


def test_scanned_pdf_triggers_ocr_and_security_hooks() -> None:
    blank_pdf = _make_blank_pdf_bytes()
    extracted_text = (
        "Annual Leave Circular POL-2026: Full-time employees receive 24 days leave. "
        "Contact hr@acme.example.com for approvals."
    )

    mock_repo = MagicMock()
    mock_repo.get.return_value = {
        "tenant_id": "acme",
        "doc_id": "doc-scanned-1",
        "filename": "scanned_circular.pdf",
        "status": DocumentStatus.PENDING_UPLOAD.value,
        "size_bytes": len(blank_pdf),
        "visibility": "tenant",
        "allowed_roles": [],
        "allowed_users": [],
        "owner_user_id": "usr-1",
    }
    mock_tenant_repo = MagicMock()
    mock_tenant_repo.get.return_value = {
        "tenant_id": "acme",
        "settings": {"pii_mode": "redact", "ocr_enabled": True},
    }

    with (
        patch("vaultrag.ingest.handler.DocumentRepo", return_value=mock_repo),
        patch("vaultrag.ingest.handler.TenantRepo", return_value=mock_tenant_repo),
        patch("vaultrag.ingest.handler.download_bytes", return_value=blank_pdf),
        patch(
            "vaultrag.ingest.parsers.gemini_client.ocr_extract_pages",
            return_value=[(1, extracted_text)],
        ) as mock_ocr,
        patch("vaultrag.ingest.handler.embed_texts", return_value=[[0.1] * 768]),
        patch("vaultrag.ingest.handler.upsert_chunks") as mock_upsert,
        patch("vaultrag.ingest.handler.append_event"),
    ):
        process_record(_make_s3_record("bucket", "uploads/acme/doc-scanned-1/original.pdf"))

    mock_ocr.assert_called_once_with(blank_pdf, mime_type="application/pdf")
    mock_upsert.assert_called_once()
    points = mock_upsert.call_args[0][0]
    assert len(points) == 1
    assert points[0].payload["ocr_used"] is True
    # PIIHook still runs on OCR-extracted text!
    assert "hr@acme.example.com" not in points[0].payload["text"]
    assert "[EMAIL_REDACTED]" in points[0].payload["text"]

    ready_call = mock_repo.update_status.call_args_list[-1]
    assert ready_call[0] == ("acme", "doc-scanned-1", DocumentStatus.READY)
    assert ready_call[1]["extra_fields"]["ocr_used"] is True
    assert ready_call[1]["extra_fields"]["ocr_pages"] == 1


def test_png_image_ingestion_succeeds_end_to_end() -> None:
    mock_repo = MagicMock()
    mock_repo.get.return_value = {
        "tenant_id": "acme",
        "doc_id": "doc-img-1",
        "filename": "whiteboard.png",
        "status": DocumentStatus.PENDING_UPLOAD.value,
        "size_bytes": len(PNG_MAGIC),
        "visibility": "tenant",
        "allowed_roles": [],
        "allowed_users": [],
        "owner_user_id": "usr-1",
    }
    mock_tenant_repo = MagicMock()
    mock_tenant_repo.get.return_value = {
        "tenant_id": "acme",
        "settings": {"pii_mode": "redact", "ocr_enabled": True},
    }

    with (
        patch("vaultrag.ingest.handler.DocumentRepo", return_value=mock_repo),
        patch("vaultrag.ingest.handler.TenantRepo", return_value=mock_tenant_repo),
        patch("vaultrag.ingest.handler.download_bytes", return_value=PNG_MAGIC),
        patch(
            "vaultrag.ingest.parsers.gemini_client.ocr_extract_pages",
            return_value=[(1, "Architecture Diagram: Gateway routes through Cognito JWT.")],
        ) as mock_ocr,
        patch("vaultrag.ingest.handler.embed_texts", return_value=[[0.2] * 768]),
        patch("vaultrag.ingest.handler.upsert_chunks"),
        patch("vaultrag.ingest.handler.append_event"),
    ):
        process_record(_make_s3_record("bucket", "uploads/acme/doc-img-1/original.png"))

    mock_ocr.assert_called_once_with(PNG_MAGIC, mime_type="image/png")
    ready_call = mock_repo.update_status.call_args_list[-1]
    assert ready_call[0] == ("acme", "doc-img-1", DocumentStatus.READY)
    assert ready_call[1]["extra_fields"]["ocr_used"] is True


def test_create_document_accepts_image_extensions() -> None:
    from fastapi.testclient import TestClient

    from vaultrag.api.app import create_app
    from vaultrag.auth.dependencies import clear_tenant_cache
    from vaultrag.auth.jwt_verifier import Claims
    from vaultrag.context import Role

    clear_tenant_cache()
    app = create_app()
    client = TestClient(app, raise_server_exceptions=False)
    claims = Claims(
        sub="usr-1",
        email="u@acme.example.com",
        tenant_id="acme",
        roles=frozenset([Role.employee]),
        token_use="id",
        raw_claims={"exp": 1800000000, "iat": 1700000000, "iss": "test", "aud": "test"},
    )
    with (
        patch("vaultrag.auth.dependencies.verify_id_token", return_value=claims),
        patch("vaultrag.auth.dependencies.TenantRepo") as mock_t,
        patch("vaultrag.api.routers.documents.DocumentRepo"),
        patch("vaultrag.api.routers.documents.append_event"),
        patch(
            "vaultrag.api.routers.documents.create_presigned_post",
            return_value={"url": "https://s3.example.com", "fields": {"key": "k"}},
        ),
    ):
        mock_t.return_value.get.return_value = {"tenant_id": "acme", "status": "ACTIVE"}
        for fname, ctype in [
            ("scan.png", "image/png"),
            ("photo.jpg", "image/jpeg"),
            ("note.webp", "image/webp"),
        ]:
            resp = client.post(
                "/documents",
                json={"filename": fname, "content_type": ctype, "size_bytes": 1024},
                headers={"Authorization": "Bearer tok"},
            )
            assert resp.status_code == 200, (
                f"Expected 200 for {fname}, got {json.dumps(resp.json())}"
            )
    clear_tenant_cache()
