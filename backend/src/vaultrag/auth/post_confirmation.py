"""AWS Cognito PostConfirmation trigger for automatic onboarding.

When a self-registered user confirms their email verification code:
1. Assigns them to the default 'employee' Cognito group so backend RBAC
   verification (cognito:groups) accepts their JWT on first sign-in.
2. Ensures their chosen custom:tenant_id exists as an ACTIVE tenant in
   DynamoDB (creating it if valid and not yet provisioned).
"""

from __future__ import annotations

import logging
import os
import re
from typing import Any

import boto3

from vaultrag.clients.dynamo import TenantRepo

logger = logging.getLogger(__name__)

DEFAULT_SIGNUP_ROLE = "employee"
TENANT_ID_REGEX = re.compile(r"^[a-z0-9][a-z0-9-]{1,30}$")


def handler(
    event: dict[str, Any],
    context: Any = None,
    *,
    cognito_client: Any = None,
    tenant_repo: TenantRepo | None = None,
) -> dict[str, Any]:
    """Assign default employee role and ensure tenant exists after email confirmation."""
    trigger = str(event.get("triggerSource", ""))
    if trigger != "PostConfirmation_ConfirmSignUp":
        return event

    user_pool_id = str(event.get("userPoolId", ""))
    username = str(event.get("userName", ""))
    attrs = (event.get("request") or {}).get("userAttributes") or {}
    tenant_id = str(attrs.get("custom:tenant_id") or "").strip().lower()
    region = str(event.get("region") or os.environ.get("AWS_REGION") or "ap-south-1")

    if user_pool_id and username:
        idp = cognito_client or boto3.client("cognito-idp", region_name=region)
        idp.admin_add_user_to_group(
            UserPoolId=user_pool_id,
            Username=username,
            GroupName=DEFAULT_SIGNUP_ROLE,
        )
        logger.info(
            "Assigned default group '%s' to confirmed user '%s'",
            DEFAULT_SIGNUP_ROLE,
            username,
        )

    if tenant_id and TENANT_ID_REGEX.match(tenant_id) and not tenant_id.startswith("st-"):
        repo = tenant_repo or TenantRepo()
        try:
            repo.get(tenant_id)
        except Exception:
            repo.put(tenant_id=tenant_id, name=tenant_id.upper(), status="ACTIVE")
            logger.info("Provisioned new ACTIVE tenant '%s' during sign-up", tenant_id)

    return event
