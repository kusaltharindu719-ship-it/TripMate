import logging
import re
from typing import Literal
from uuid import uuid4

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.routing import APIRoute
from pydantic import BaseModel, Field, field_validator, model_validator

from app.core.config import get_settings
from app.core.security import CurrentUser, get_current_user

settings = get_settings()
logger = logging.getLogger(__name__)
REFRESH_COOKIE = "tripmate_refresh"
EMAIL_RESPONSE = {"message": "If the address is eligible, check your inbox and spam folder for the email."}
PUBLIC_ROLES = Literal["traveler", "accommodation_owner", "restaurant_owner", "driver"]


def log_auth_failure(stage: str, response: httpx.Response) -> None:
    data = response_data(response)
    code = data.get("error_code") or data.get("code")
    if not isinstance(code, str) or not re.fullmatch(r"[A-Za-z0-9_]{1,64}", code):
        code = "unavailable"
    logger.warning(
        "Supabase Auth request rejected: stage=%s status=%d code=%s",
        stage, response.status_code, code,
    )


class AuthRoute(APIRoute):
    def get_route_handler(self):
        handle = super().get_route_handler()

        async def safe_handler(request: Request):
            try:
                response = await handle(request)
            except RequestValidationError as exc:
                errors = [
                    {"loc": list(error["loc"]), "msg": error["msg"]}
                    for error in exc.errors()
                ]
                raise HTTPException(422, errors, headers={"Cache-Control": "no-store"}) from None
            except HTTPException as exc:
                exc.headers = {**(exc.headers or {}), "Cache-Control": "no-store"}
                raise
            response.headers["Cache-Control"] = "no-store"
            return response

        return safe_handler


router = APIRouter(prefix="/auth", tags=["Authentication"], route_class=AuthRoute)


class EmailRequest(BaseModel):
    email: str = Field(max_length=254, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value):
        return value.strip().lower() if isinstance(value, str) else value


class LoginRequest(EmailRequest):
    password: str = Field(min_length=1, max_length=256)


class NewPassword(BaseModel):
    password: str = Field(min_length=8, max_length=72)
    confirm_password: str = Field(max_length=72)

    @model_validator(mode="after")
    def validate_password(self):
        if len(self.password.encode("utf-8")) > 72:
            raise ValueError("Password must be at most 72 UTF-8 bytes.")
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match.")
        return self


class RegisterRequest(EmailRequest, NewPassword):
    full_name: str = Field(min_length=1, max_length=120)
    phone: str | None = Field(default=None, pattern=r"^\+?[0-9][0-9 ().-]{5,24}$")
    role: PUBLIC_ROLES

    @field_validator("full_name", "phone", mode="before")
    @classmethod
    def trim_contact(cls, value):
        return value.strip() if isinstance(value, str) else value


class TokenHash(BaseModel):
    token_hash: str = Field(min_length=1, max_length=512)


class ResetRequest(NewPassword, TokenHash):
    pass


def supabase_request(method, path, *, payload=None, params=None, token=None, service=False):
    key = settings.supabase_secret_key if service else settings.supabase_publishable_key
    headers = {"apikey": key}
    bearer = token or (key if service and not key.startswith("sb_secret_") else None)
    if bearer:
        headers["Authorization"] = f"Bearer {bearer}"
    try:
        result = httpx.request(
            method, f"{settings.supabase_url.rstrip('/')}{path}",
            headers=headers, json=payload, params=params, timeout=10.0,
        )
    except httpx.RequestError:
        raise HTTPException(503, "Authentication is temporarily unavailable.") from None
    return result


def email_redirect(path):
    return {"redirect_to": f"{settings.auth_frontend_url.rstrip('/')}{path}"}


def response_data(result):
    try:
        data = result.json()
    except ValueError:
        return {}
    return data if isinstance(data, dict) else {}


def require_browser_request(x_tripmate_auth: Literal["1"] = Header()):
    # A browser must preflight this header before sending the session cookie.
    return None


def store_session(response, data):
    if not data.get("refresh_token") or not data.get("access_token"):
        raise HTTPException(503, "Authentication is temporarily unavailable.")
    response.set_cookie(
        REFRESH_COOKIE, data["refresh_token"], httponly=True,
        secure=settings.auth_cookie_secure, samesite="lax", path="/auth",
        max_age=30 * 24 * 60 * 60,
    )
    return {
        "access_token": data["access_token"],
        "token_type": "bearer",
        "expires_in": data.get("expires_in"),
    }


def clear_session(response):
    response.delete_cookie(
        REFRESH_COOKIE, path="/auth", httponly=True,
        secure=settings.auth_cookie_secure, samesite="lax",
    )


def check_email_delivery(result):
    # Keep duplicate/missing accounts and upstream per-address limits indistinguishable.
    if result.status_code >= 500:
        raise HTTPException(503, "Email delivery is temporarily unavailable.")
    return EMAIL_RESPONSE


@router.post("/register", status_code=202)
def register(data: RegisterRequest):
    nonce = str(uuid4())
    prepared = supabase_request("POST", "/rest/v1/rpc/prepare_registration", service=True, payload={
        "p_nonce": nonce, "p_email": data.email, "p_full_name": data.full_name,
        "p_phone": data.phone, "p_role": data.role,
    })
    if not prepared.is_success:
        log_auth_failure("prepare_registration", prepared)
        raise HTTPException(503, "Registration is temporarily unavailable.")
    result = supabase_request("POST", "/auth/v1/signup", params=email_redirect("/auth/verify"), payload={
        "email": data.email, "password": data.password,
        "data": {"tripmate_registration": nonce},
    })
    code = response_data(result).get("error_code")
    if code == "weak_password":
        raise HTTPException(400, "Choose a stronger password that meets the account password policy.")
    if code == "signup_disabled":
        raise HTTPException(503, "Public registration is unavailable.")
    if not result.is_success and result.status_code != 429 and code not in {
        "user_already_exists", "email_exists", "over_email_send_rate_limit",
    }:
        log_auth_failure("signup", result)
        raise HTTPException(503, "Registration is temporarily unavailable.")
    return EMAIL_RESPONSE


@router.post("/resend-verification", status_code=202)
def resend_verification(data: EmailRequest):
    return check_email_delivery(supabase_request(
        "POST", "/auth/v1/resend", params=email_redirect("/auth/verify"),
        payload={"type": "signup", "email": data.email},
    ))


@router.post("/verify")
def verify_email(data: TokenHash):
    result = supabase_request(
        "POST", "/auth/v1/verify", payload={"token_hash": data.token_hash, "type": "email"},
    )
    if result.status_code >= 500:
        raise HTTPException(503, "Verification is temporarily unavailable.")
    if not result.is_success:
        raise HTTPException(400, "This verification link is invalid or has expired. Request a new email.")
    token = response_data(result).get("access_token")
    if token:
        revoke_email_session(token)
    return {"message": "Email verified. You can now sign in."}


@router.post("/login", dependencies=[Depends(require_browser_request)])
def login(data: LoginRequest, response: Response):
    result = supabase_request("POST", "/auth/v1/token", params={"grant_type": "password"},
                              payload={"email": data.email, "password": data.password})
    body = response_data(result)
    if not result.is_success:
        log_auth_failure("password_login", result)
    if result.status_code >= 500:
        raise HTTPException(503, "Sign-in is temporarily unavailable.")
    if result.status_code == 429:
        raise HTTPException(429, "Too many attempts. Try again shortly.")
    if not result.is_success:
        if body.get("error_code") == "email_not_confirmed":
            raise HTTPException(403, {"code": "email_not_confirmed", "message": "Verify your email before signing in."})
        raise HTTPException(401, "Invalid email or password.")
    if not (body.get("user") or {}).get("email_confirmed_at"):
        raise HTTPException(403, {"code": "email_not_confirmed", "message": "Verify your email before signing in."})
    user = get_current_user(body.get("access_token", ""))
    session = store_session(response, body)
    return {**session, "user": user.model_dump()}


def refresh_session(refresh_token):
    return supabase_request(
        "POST", "/auth/v1/token", params={"grant_type": "refresh_token"},
        payload={"refresh_token": refresh_token},
    )


@router.post("/refresh", dependencies=[Depends(require_browser_request)])
def refresh(request: Request, response: Response):
    token = request.cookies.get(REFRESH_COOKIE)
    if not token:
        raise HTTPException(401, "Authentication required.")
    result = refresh_session(token)
    if result.status_code >= 500 or result.status_code == 429:
        raise HTTPException(503, "Session renewal is temporarily unavailable.")
    if not result.is_success:
        response.status_code = 401
        clear_session(response)
        return {"detail": "Your session expired. Please sign in again."}
    body = response_data(result)
    session = store_session(response, body)
    try:
        user = get_current_user(body["access_token"])
    except HTTPException as error:
        if error.status_code not in (401, 403):
            # Keep the rotated cookie so a transient profile service outage is recoverable.
            response.status_code = 503
            return {"detail": "Session renewal is temporarily unavailable."}
        clear_session(response)
        response.status_code = error.status_code
        return {"detail": error.detail}
    return {**session, "user": user.model_dump()}


@router.post("/logout", dependencies=[Depends(require_browser_request)])
def logout(request: Request, response: Response):
    token = request.cookies.get(REFRESH_COOKIE)
    clear_session(response)
    if token:
        try:
            refreshed = refresh_session(token)
            access_token = response_data(refreshed).get("access_token")
            if access_token:
                revoked = supabase_request("POST", "/auth/v1/logout", params={"scope": "local"},
                                           token=access_token)
                if not revoked.is_success:
                    response.status_code = 503
                    return {"detail": "Signed out in this browser. The server could not revoke the session."}
            elif refreshed.status_code >= 500 or refreshed.status_code == 429:
                raise HTTPException(503)
        except HTTPException:
            response.status_code = 503
            return {"detail": "Signed out in this browser. The server could not revoke the session."}
    return {"message": "Signed out."}


@router.get("/me")
def get_me(user: CurrentUser = Depends(get_current_user)):
    return {"authenticated": True, "user": user.model_dump()}


@router.post("/forgot-password", status_code=202)
def forgot_password(data: EmailRequest):
    return check_email_delivery(supabase_request(
        "POST", "/auth/v1/recover", params=email_redirect("/auth/reset"),
        payload={"email": data.email},
    ))


def revoke_email_session(token):
    try:
        supabase_request("POST", "/auth/v1/logout", token=token, params={"scope": "local"})
    except HTTPException:
        # Email exchange sessions are never returned to the browser.
        pass


@router.post("/reset-password")
def reset_password(data: ResetRequest):
    verified = supabase_request("POST", "/auth/v1/verify",
                                payload={"type": "recovery", "token_hash": data.token_hash})
    if verified.status_code >= 500:
        raise HTTPException(503, "Password recovery is temporarily unavailable.")
    token = response_data(verified).get("access_token")
    if not verified.is_success or not token:
        raise HTTPException(400, "This recovery link is invalid or has expired. Request a new link.")
    try:
        changed = supabase_request("PUT", "/auth/v1/user", token=token, payload={"password": data.password})
    finally:
        revoke_email_session(token)
    if changed.status_code >= 500:
        raise HTTPException(503, "Password recovery is temporarily unavailable. Request a new link.")
    if not changed.is_success:
        raise HTTPException(400, "Password could not be changed. Request a new link and choose a different, stronger password.")
    return {"message": "Password updated. Sign in with your new password."}
