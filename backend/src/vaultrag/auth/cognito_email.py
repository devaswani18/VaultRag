"""AWS Cognito CustomMessage trigger for branded VaultRAG HTML emails.

Customizes verification, password reset, resend-code, and admin-invite emails
sent by Cognito without requiring external SMTP or SES sandbox approvals.
"""

from __future__ import annotations

import html
import logging
from typing import Any

logger = logging.getLogger(__name__)


def _render_email_html(
    *,
    badge: str,
    heading: str,
    intro: str,
    code_label: str,
    code_value: str,
    tenant_id: str,
    email: str,
    username_value: str | None = None,
    footer_note: str,
) -> str:
    """Render responsive inline-CSS HTML email for major webmail clients."""
    username_block = ""
    if username_value is not None:
        username_block = (
            '<div style="margin: 16px 0 8px 0; padding: 12px 16px; '
            'background-color: #101522; border: 1px solid #242c44; border-radius: 8px;">'
            '<div style="font-size: 11px; text-transform: uppercase; '
            'letter-spacing: 0.08em; color: #9da8c3; margin-bottom: 4px;">Username</div>'
            "<div style=\"font-family: 'Courier New', Courier, monospace; "
            f'font-size: 15px; font-weight: 700; color: #f0f3fa;">{username_value}</div>'
            "</div>"
        )

    safe_badge = html.escape(badge)
    safe_heading = html.escape(heading)
    safe_label = html.escape(code_label)
    safe_footer = html.escape(footer_note)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{safe_heading}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0a0d14;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
  color: #f0f3fa;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
    style="background-color: #0a0d14; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
          style="max-width: 560px; background-color: #171d30;
          border: 1px solid #242c44; border-radius: 14px; overflow: hidden;">
          <tr>
            <td style="padding: 24px 28px;
              background: linear-gradient(135deg, #101522 0%, #1b2440 100%);
              border-bottom: 1px solid #242c44;">
              <div style="font-size: 20px; font-weight: 800; color: #f0f3fa;">
                VaultRAG
              </div>
              <div style="margin-top: 6px; display: inline-block; padding: 3px 10px;
                border-radius: 999px; background-color: rgba(79, 104, 245, 0.18);
                border: 1px solid rgba(79, 104, 245, 0.45); color: #8da2fb;
                font-size: 11px; font-weight: 600; text-transform: uppercase;
                letter-spacing: 0.06em;">
                {safe_badge}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding: 28px;">
              <h1 style="margin: 0 0 12px 0; font-size: 22px; line-height: 1.3;
                color: #f0f3fa;">
                {safe_heading}
              </h1>
              <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.6;
                color: #9da8c3;">
                {intro}
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
                style="margin: 14px 0; background-color: #101522;
                border: 1px solid #242c44; border-radius: 8px;">
                <tr>
                  <td style="padding: 12px 16px; font-size: 13px; color: #9da8c3;">
                    <strong style="color: #f0f3fa;">Account:</strong> {email}<br />
                    <strong style="color: #f0f3fa;">Tenant Vault:</strong> {tenant_id}
                  </td>
                </tr>
              </table>
              {username_block}
              <div style="margin: 20px 0; padding: 18px 16px; background-color: #101522;
                border: 1px solid #4f68f5; border-radius: 10px; text-align: center;">
                <div style="font-size: 11px; text-transform: uppercase;
                  letter-spacing: 0.1em; color: #8da2fb; font-weight: 700;
                  margin-bottom: 8px;">
                  {safe_label}
                </div>
                <div style="font-family: 'Courier New', Courier, monospace;
                  font-size: 30px; font-weight: 800; letter-spacing: 6px;
                  color: #ffffff;">
                  {code_value}
                </div>
              </div>
              <p style="margin: 16px 0 0 0; font-size: 12px; line-height: 1.5;
                color: #647196;">
                {safe_footer}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding: 16px 28px; background-color: #101522;
              border-top: 1px solid #242c44; font-size: 11px; color: #647196;">
              Zero-Trust Multi-Tenant RAG &middot; PII Protection &middot; Audit Ledger
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def handler(event: dict[str, Any], context: Any = None) -> dict[str, Any]:
    """Customize Cognito verification, resend, password-reset, and invite emails."""
    trigger = str(event.get("triggerSource", ""))
    request = event.get("request") or {}
    response = event.setdefault("response", {})
    attrs = request.get("userAttributes") or {}

    raw_email = str(attrs.get("email") or event.get("userName") or "User")
    raw_tenant = str(attrs.get("custom:tenant_id") or "default")
    safe_email = html.escape(raw_email)
    safe_tenant = html.escape(raw_tenant)

    # Cognito requires literal codeParameter ({####}) and usernameParameter ({username})
    code_param = str(request.get("codeParameter") or "{####}")
    username_param = str(request.get("usernameParameter") or "{username}")

    if trigger in ("CustomMessage_SignUp", "CustomMessage_ResendCode"):
        is_resend = trigger == "CustomMessage_ResendCode"
        subject = (
            "VaultRAG — New Verification Code"
            if is_resend
            else "Welcome to VaultRAG — Confirm Your Account"
        )
        heading = "Your new verification code" if is_resend else "Welcome to VaultRAG"
        intro = (
            "Here is your requested verification code to activate your VaultRAG workspace access."
            if is_resend
            else (
                "Your Zero-Trust VaultRAG account has been created. Enter the verification "
                "code below on the sign-in page to verify your email and unlock your vault."
            )
        )
        response["emailSubject"] = subject
        response["emailMessage"] = _render_email_html(
            badge="Account Verification",
            heading=heading,
            intro=intro,
            code_label="Verification Code",
            code_value=code_param,
            tenant_id=safe_tenant,
            email=safe_email,
            footer_note=(
                "If you did not create a VaultRAG account, you can safely ignore this message."
            ),
        )
    elif trigger == "CustomMessage_ForgotPassword":
        response["emailSubject"] = "VaultRAG — Reset Your Password"
        response["emailMessage"] = _render_email_html(
            badge="Password Recovery",
            heading="Reset your VaultRAG password",
            intro=(
                "We received a request to reset the password for your VaultRAG account. "
                "Enter the recovery code below along with your new password."
            ),
            code_label="Password Reset Code",
            code_value=code_param,
            tenant_id=safe_tenant,
            email=safe_email,
            footer_note=(
                "If you did not request a password reset, please ignore this email. "
                "Your account remains protected."
            ),
        )
    elif trigger == "CustomMessage_AdminCreateUser":
        response["emailSubject"] = "You're Invited to VaultRAG — Account Created"
        response["emailMessage"] = _render_email_html(
            badge="Workspace Invitation",
            heading="Your VaultRAG account is ready",
            intro=(
                "An administrator has created a VaultRAG account for your organization. "
                "Use your username and temporary password below to sign in."
            ),
            code_label="Temporary Password",
            code_value=code_param,
            tenant_id=safe_tenant,
            email=safe_email,
            username_value=username_param,
            footer_note=(
                "For your security, you will be prompted to set a permanent password "
                "on your first sign-in."
            ),
        )
    elif trigger in (
        "CustomMessage_VerifyUserAttribute",
        "CustomMessage_UpdateUserAttribute",
    ):
        response["emailSubject"] = "VaultRAG — Verify Email Update"
        response["emailMessage"] = _render_email_html(
            badge="Security Verification",
            heading="Verify your updated email address",
            intro=(
                "Please enter the verification code below to confirm your email "
                "address update in VaultRAG."
            ),
            code_label="Verification Code",
            code_value=code_param,
            tenant_id=safe_tenant,
            email=safe_email,
            footer_note=(
                "If you did not initiate this change, please contact your "
                "tenant administrator immediately."
            ),
        )
    else:
        logger.info("Unhandled Cognito triggerSource=%s; keeping default message", trigger)

    return event
