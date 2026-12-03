from __future__ import annotations

from vaultrag.auth.cognito_email import handler


def _make_event(
    trigger_source: str,
    *,
    email: str = "dev@acme.example.com",
    tenant_id: str = "acme",
    code_param: str = "{####}",
    username_param: str = "{username}",
) -> dict:
    return {
        "version": "1",
        "triggerSource": trigger_source,
        "region": "ap-south-1",
        "userPoolId": "ap-south-1_test",
        "userName": email,
        "request": {
            "userAttributes": {
                "email": email,
                "custom:tenant_id": tenant_id,
            },
            "codeParameter": code_param,
            "usernameParameter": username_param,
        },
        "response": {
            "smsMessage": None,
            "emailMessage": None,
            "emailSubject": None,
        },
    }


def test_signup_custom_message_contains_code_and_branding() -> None:
    ev = _make_event("CustomMessage_SignUp")
    out = handler(ev)
    resp = out["response"]
    assert "Welcome to VaultRAG" in resp["emailSubject"]
    assert "{####}" in resp["emailMessage"]
    assert "acme" in resp["emailMessage"]
    assert "dev@acme.example.com" in resp["emailMessage"]


def test_resend_code_custom_message() -> None:
    ev = _make_event("CustomMessage_ResendCode")
    out = handler(ev)
    assert "New Verification Code" in out["response"]["emailSubject"]
    assert "{####}" in out["response"]["emailMessage"]


def test_forgot_password_custom_message() -> None:
    ev = _make_event("CustomMessage_ForgotPassword")
    out = handler(ev)
    assert "Reset Your Password" in out["response"]["emailSubject"]
    assert "{####}" in out["response"]["emailMessage"]


def test_admin_create_user_includes_username_and_code_placeholders() -> None:
    ev = _make_event("CustomMessage_AdminCreateUser")
    out = handler(ev)
    msg = out["response"]["emailMessage"]
    assert "Account Created" in out["response"]["emailSubject"]
    assert "{username}" in msg
    assert "{####}" in msg


def test_html_escapes_untrusted_attributes() -> None:
    ev = _make_event(
        "CustomMessage_SignUp",
        email="user+<script>@acme.com",
        tenant_id="acme<img src=x>",
    )
    out = handler(ev)
    msg = out["response"]["emailMessage"]
    assert "<script>" not in msg
    assert "<img src=x>" not in msg
    assert "&lt;script&gt;" in msg
    assert "&lt;img src=x&gt;" in msg


def test_unknown_trigger_leaves_response_intact() -> None:
    ev = _make_event("CustomMessage_Unknown")
    ev["response"]["emailSubject"] = "default"
    out = handler(ev)
    assert out["response"]["emailSubject"] == "default"
