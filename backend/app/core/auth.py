"""Workspace authentication, PBKDF2 password hashing, and HMAC session tokens."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from dataclasses import dataclass
from typing import Annotated

from fastapi import Header, HTTPException, status

from app.core.config import settings

_SIGNING_KEY = (
    settings.api_token or os.environ.get("SESSION_SECRET") or "cartographer-local-dev-key"
).encode("utf-8")


@dataclass(frozen=True)
class WorkspaceContext:
    user_id: str
    workspace_id: str
    auth_method: str


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"pbkdf2_sha256${salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, salt, digest = stored_hash.split("$", 2)
    except ValueError:
        return False
    if algo != "pbkdf2_sha256":
        return False
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return hmac.compare_digest(dk.hex(), digest)


def create_session_token(user_id: str, workspace_id: str, ttl_seconds: int = 86400 * 7) -> str:
    payload = {
        "uid": user_id,
        "ws": workspace_id,
        "exp": int(time.time()) + ttl_seconds,
    }
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
    sig = hmac.new(_SIGNING_KEY, b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def decode_session_token(token: str) -> dict | None:
    try:
        b64, sig = token.split(".", 1)
    except ValueError:
        return None
    expected = hmac.new(_SIGNING_KEY, b64.encode("ascii"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    padding = "=" * ((4 - len(b64) % 4) % 4)
    try:
        payload = json.loads(base64.urlsafe_b64decode(b64 + padding).decode("utf-8"))
    except Exception:
        return None
    if int(payload.get("exp", 0)) < int(time.time()):
        return None
    return payload


def get_workspace_context(
    authorization: Annotated[str | None, Header()] = None,
    x_workspace_id: Annotated[str | None, Header(alias="X-Workspace-Id")] = None,
) -> WorkspaceContext:
    """Resolve authenticated user + tenant workspace; falls back to 'default' in local mode."""
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
        decoded = decode_session_token(token)
        if decoded:
            ws = str(decoded.get("ws") or "default")
            if x_workspace_id and x_workspace_id != ws:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Cross-workspace access denied for this token.",
                )
            return WorkspaceContext(
                user_id=str(decoded["uid"]),
                workspace_id=ws,
                auth_method="bearer_session",
            )
    ws_id = (x_workspace_id or "default").strip()
    allowed_chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-"
    if not ws_id or any(ch not in allowed_chars for ch in ws_id):
        raise HTTPException(status_code=400, detail="Invalid X-Workspace-Id header.")
    return WorkspaceContext(
        user_id="local-user", workspace_id=ws_id, auth_method="workspace_header"
    )
