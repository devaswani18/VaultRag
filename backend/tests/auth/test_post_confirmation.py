from __future__ import annotations

from unittest.mock import MagicMock

from vaultrag.auth.post_confirmation import handler
from vaultrag.errors import NotFound


def _make_event(
    *,
    trigger: str = "PostConfirmation_ConfirmSignUp",
    tenant_id: str = "acme",
    username: str = "user-sub-123",
) -> dict:
    return {
        "version": "1",
        "triggerSource": trigger,
        "region": "ap-south-1",
        "userPoolId": "ap-south-1_testpool",
        "userName": username,
        "request": {
            "userAttributes": {
                "email": "new@example.com",
                "custom:tenant_id": tenant_id,
            }
        },
        "response": {},
    }


def test_post_confirmation_assigns_employee_group_for_existing_tenant() -> None:
    cognito = MagicMock()
    tenant_repo = MagicMock()
    tenant_repo.get.return_value = {"tenant_id": "acme", "status": "ACTIVE"}

    ev = _make_event(tenant_id="acme")
    out = handler(ev, cognito_client=cognito, tenant_repo=tenant_repo)

    assert out is ev
    cognito.admin_add_user_to_group.assert_called_once_with(
        UserPoolId="ap-south-1_testpool",
        Username="user-sub-123",
        GroupName="employee",
    )
    tenant_repo.put.assert_not_called()


def test_post_confirmation_creates_missing_valid_tenant() -> None:
    cognito = MagicMock()
    tenant_repo = MagicMock()
    tenant_repo.get.side_effect = NotFound("Tenant not found")

    ev = _make_event(tenant_id="neworg")
    handler(ev, cognito_client=cognito, tenant_repo=tenant_repo)

    cognito.admin_add_user_to_group.assert_called_once()
    tenant_repo.put.assert_called_once_with(
        tenant_id="neworg",
        name="NEWORG",
        status="ACTIVE",
    )


def test_post_confirmation_skips_reserved_st_prefix_tenant() -> None:
    cognito = MagicMock()
    tenant_repo = MagicMock()

    ev = _make_event(tenant_id="st-evil")
    handler(ev, cognito_client=cognito, tenant_repo=tenant_repo)

    cognito.admin_add_user_to_group.assert_called_once()
    tenant_repo.get.assert_not_called()
    tenant_repo.put.assert_not_called()


def test_post_confirmation_ignores_forgot_password_trigger() -> None:
    cognito = MagicMock()
    tenant_repo = MagicMock()

    ev = _make_event(trigger="PostConfirmation_ConfirmForgotPassword")
    handler(ev, cognito_client=cognito, tenant_repo=tenant_repo)

    cognito.admin_add_user_to_group.assert_not_called()
    tenant_repo.get.assert_not_called()
