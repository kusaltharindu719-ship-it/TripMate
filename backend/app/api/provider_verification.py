"""Self-service provider applications using the caller's Supabase permissions."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict
import httpx

from app.core.config import get_settings
from app.core.security import CurrentUser, get_access_token, require_roles

router = APIRouter(prefix="/provider/verification", tags=["Provider Verification"])
settings = get_settings()
PROVIDER_TYPES = {
    "accommodation_owner": "accommodation",
    "restaurant_owner": "restaurant",
    "driver": "driver",
}
provider_user = require_roles(*PROVIDER_TYPES)
FIELDS = "id,provider_type,status,submitted_at,reviewed_at,review_notes"


class Application(BaseModel):
    model_config = ConfigDict(extra="forbid")


def rest(method, table, token, *, prefer="return=representation", **options):
    headers = {
        "apikey": settings.supabase_publishable_key,
        "Authorization": f"Bearer {token}",
        "Prefer": prefer,
    }
    try:
        return httpx.request(method, f"{settings.supabase_url.rstrip('/')}/rest/v1/{table}",
                             headers=headers, timeout=10, **options)
    except httpx.RequestError:
        raise HTTPException(503, "The verification service is temporarily unavailable.") from None


def get_application(user, token):
    result = rest("GET", "provider_verifications", token, params={
        "user_id": f"eq.{user.id}", "provider_type": f"eq.{PROVIDER_TYPES[user.role]}",
        "select": FIELDS,
    })
    if not result.is_success:
        raise HTTPException(502, "Unable to load verification status.")
    rows = result.json()
    return rows[0] if rows else None


def require_approved_provider(user: CurrentUser = Depends(provider_user), token: str = Depends(get_access_token)):
    application = get_application(user, token)
    if not application or application["status"] != "approved":
        raise HTTPException(403, "Provider approval is required for this operation.")
    return user


@router.get("")
def status(user: CurrentUser = Depends(provider_user), token: str = Depends(get_access_token)):
    return {"provider_type": PROVIDER_TYPES[user.role], "application": get_application(user, token)}


@router.post("", status_code=201)
def submit(_: Application, user: CurrentUser = Depends(provider_user), token: str = Depends(get_access_token)):
    result = rest("POST", "provider_verifications", token,
                  params={"select": FIELDS}, json={
                      "user_id": user.id, "provider_type": PROVIDER_TYPES[user.role], "status": "pending",
                  })
    if result.status_code == 409:
        raise HTTPException(409, "An application already exists. Refresh your verification status.")
    if not result.is_success:
        raise HTTPException(502, "Unable to submit verification. Please try again.")
    return {"provider_type": PROVIDER_TYPES[user.role], "application": result.json()[0]}
