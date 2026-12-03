from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from typing import Literal, Optional
from uuid import UUID
from urllib.parse import quote
import httpx
from starlette.concurrency import run_in_threadpool
from app.api.driver_evidence import BUCKET, storage
from app.api.provider_verification import rest
from app.core.config import get_settings
from app.core.security import CurrentUser, get_access_token, require_roles

router = APIRouter(prefix="/admin/verifications", tags=["Admin Verifications"])
settings = get_settings()

@router.get("/{kind}/{document_id}/preview")
async def private_document_preview(
    kind: Literal["driver-documents", "vehicle-documents"],
    document_id: int,
    response: Response,
    _admin: CurrentUser = Depends(require_roles("admin")),
    token: str = Depends(get_access_token),
):
    result = await run_in_threadpool(rest, "GET", kind.replace("-", "_"), token,
                                     params={"id": f"eq.{document_id}", "select": "storage_path"})
    if not result.is_success:
        raise HTTPException(502, "Unable to locate the private document.")
    rows = result.json()
    if not rows:
        raise HTTPException(404, "Document not found.")
    path = rows[0]["storage_path"]
    if not path or any(part in ("", ".", "..") for part in path.split("/")):
        raise HTTPException(404, "The private document path is unavailable.")
    signed = await storage("POST", f"object/sign/{BUCKET}/{quote(path)}", token, json={"expiresIn": "60"})
    url = signed.json().get("signedURL") if signed.is_success else None
    if not isinstance(url, str) or not url.startswith(f"/object/sign/{BUCKET}/"):
        raise HTTPException(502, "Unable to open the private document.")
    response.headers["Cache-Control"] = "no-store"
    return {"url": f"{settings.supabase_url.rstrip('/')}/storage/v1{url}"}

def admin_headers(token: str):
    return {
        "apikey": settings.supabase_publishable_key,
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }

# Pydantic Models for Reviews
class ReviewPayload(BaseModel):
    decision: Literal["approved", "rejected", "suspended"]
    notes: Optional[str] = Field(default=None, max_length=2000)


DRIVER_APPROVAL_ERRORS = {
    "Driver profile is required before approval",
    "Driver licence information is required before approval",
    "Expired driver licence cannot be approved",
    "An approved identity document is required before driver approval",
}

# --- 1. ADMIN READ (GET) ENDPOINTS ---

@router.get("/providers")
def get_provider_verifications(
    status: Optional[str] = None,
    _admin: CurrentUser = Depends(require_roles("admin")),
    token: str = Depends(get_access_token)
):
    params = {"order": "submitted_at.desc"}
    if status:
        params["status"] = f"eq.{status}"

    response = httpx.get(
        f"{settings.supabase_url}/rest/v1/provider_verifications",
        params=params,
        headers=admin_headers(token),
        timeout=10.0,
    )
    if response.status_code >= 400:
        raise HTTPException(status_code=response.status_code, detail="Failed to fetch provider verifications")
    return response.json()

@router.get("/drivers")
def get_driver_verifications(
    status: Optional[str] = None,
    _admin: CurrentUser = Depends(require_roles("admin")),
    token: str = Depends(get_access_token)
):
    params = {"provider_type": "eq.driver"}
    if status:
        params["status"] = f"eq.{status}"

    response = httpx.get(
        f"{settings.supabase_url}/rest/v1/provider_verifications",
        params=params,
        headers=admin_headers(token),
        timeout=10.0,
    )
    if response.status_code >= 400:
        raise HTTPException(status_code=response.status_code, detail="Failed to fetch driver verifications")
    return response.json()

@router.get("/vehicles")
def get_vehicle_verifications(
    status: Optional[str] = None,
    _admin: CurrentUser = Depends(require_roles("admin")),
    token: str = Depends(get_access_token)
):
    params = {}
    if status:
        params["status"] = f"eq.{status}"

    response = httpx.get(
        f"{settings.supabase_url}/rest/v1/vehicle_verifications",
        params=params,
        headers=admin_headers(token),
        timeout=10.0,
    )
    if response.status_code >= 400:
        raise HTTPException(status_code=response.status_code, detail="Failed to fetch vehicle verifications")
    return response.json()

@router.get("/driver-documents")
def get_driver_documents(
    driver_id: UUID,
    _admin: CurrentUser = Depends(require_roles("admin")),
    token: str = Depends(get_access_token)
):
    response = httpx.get(
        f"{settings.supabase_url}/rest/v1/driver_documents",
        params={"driver_id": f"eq.{driver_id}"},
        headers=admin_headers(token),
        timeout=10.0
    )
    if response.status_code >= 400:
        raise HTTPException(status_code=response.status_code, detail="Failed to fetch driver documents")
    return response.json()

@router.get("/vehicle-documents")
def get_vehicle_documents(
    vehicle_id: int,
    _admin: CurrentUser = Depends(require_roles("admin")),
    token: str = Depends(get_access_token)
):
    response = httpx.get(
        f"{settings.supabase_url}/rest/v1/vehicle_documents",
        params={"vehicle_id": f"eq.{vehicle_id}"},
        headers=admin_headers(token),
        timeout=10.0
    )
    if response.status_code >= 400:
        raise HTTPException(status_code=response.status_code, detail="Failed to fetch vehicle documents")
    return response.json()

@router.get("/audit")
def get_verification_audit_log(
    _admin: CurrentUser = Depends(require_roles("admin")),
    token: str = Depends(get_access_token)
):
    response = httpx.get(
        f"{settings.supabase_url}/rest/v1/verification_audit_log",
        params={"order": "created_at.desc"},
        headers=admin_headers(token),
        timeout=10.0
    )
    if response.status_code >= 400:
        raise HTTPException(status_code=response.status_code, detail="Failed to fetch audit log")
    return response.json()


# --- 2. ADMIN REVIEW (POST) RPC ENDPOINTS ---

@router.post("/providers/{user_id}/{provider_type}/review")
def review_provider(
    user_id: UUID,
    provider_type: Literal["restaurant", "accommodation", "driver"],
    payload: ReviewPayload,
    _admin: CurrentUser = Depends(require_roles("admin")),
    token: str = Depends(get_access_token)
):
    rpc_response = httpx.post(
        f"{settings.supabase_url}/rest/v1/rpc/review_provider_verification",
        headers=admin_headers(token),
        json={
            "p_user_id": str(user_id),
            "p_provider_type": provider_type,
            "p_decision": payload.decision,
            "p_notes": payload.notes
        },
        timeout=10.0
    )
    if rpc_response.status_code >= 400:
        try:
            message = rpc_response.json().get("message")
        except (AttributeError, ValueError):
            message = None
        detail = message if isinstance(message, str) and message in DRIVER_APPROVAL_ERRORS else "Could not review provider verification"
        raise HTTPException(status_code=rpc_response.status_code, detail=detail)
    return {"status": "success", "message": "Provider verification reviewed successfully"}

@router.post("/driver-documents/{document_id}/review")
def review_driver_doc(
    document_id: int,
    payload: ReviewPayload,
    _admin: CurrentUser = Depends(require_roles("admin")),
    token: str = Depends(get_access_token)
):
    rpc_response = httpx.post(
        f"{settings.supabase_url}/rest/v1/rpc/review_driver_document",
        headers=admin_headers(token),
        json={
            "p_document_id": document_id,
            "p_decision": payload.decision,
            "p_notes": payload.notes
        },
        timeout=10.0
    )
    if rpc_response.status_code >= 400:
        raise HTTPException(status_code=rpc_response.status_code, detail="Could not review driver document")
    return {"status": "success", "message": "Driver document reviewed successfully"}

@router.post("/vehicle-documents/{document_id}/review")
def review_vehicle_doc(
    document_id: int,
    payload: ReviewPayload,
    _admin: CurrentUser = Depends(require_roles("admin")),
    token: str = Depends(get_access_token)
):
    rpc_response = httpx.post(
        f"{settings.supabase_url}/rest/v1/rpc/review_vehicle_document",
        headers=admin_headers(token),
        json={
            "p_document_id": document_id,
            "p_decision": payload.decision,
            "p_notes": payload.notes
        },
        timeout=10.0
    )
    if rpc_response.status_code >= 400:
        raise HTTPException(status_code=rpc_response.status_code, detail="Could not review vehicle document")
    return {"status": "success", "message": "Vehicle document reviewed successfully"}

@router.post("/vehicles/{vehicle_id}/review")
def review_vehicle(
    vehicle_id: int,
    payload: ReviewPayload,
    _admin: CurrentUser = Depends(require_roles("admin")),
    token: str = Depends(get_access_token)
):
    rpc_response = httpx.post(
        f"{settings.supabase_url}/rest/v1/rpc/review_vehicle_verification",
        headers=admin_headers(token),
        json={
            "p_vehicle_id": vehicle_id,
            "p_decision": payload.decision,
            "p_notes": payload.notes
        },
        timeout=10.0
    )
    if rpc_response.status_code >= 400:
        raise HTTPException(status_code=rpc_response.status_code, detail="Could not review vehicle verification")
    return {"status": "success", "message": "Vehicle verification reviewed successfully"}
