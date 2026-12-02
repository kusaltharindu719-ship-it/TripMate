"""Driver licensing and private identity evidence for the existing review RPCs."""

from datetime import date
from typing import Literal
from urllib.parse import quote
from uuid import uuid4

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field
from starlette.concurrency import run_in_threadpool

from app.api.provider_verification import rest
from app.core.config import get_settings
from app.core.security import CurrentUser, get_access_token, require_roles

router = APIRouter(prefix="/driver/verification", tags=["Driver Verification"])
settings = get_settings()
driver_user = require_roles("driver")
BUCKET = "tripmate-private-documents"
MAX_BYTES = 10 * 1024 * 1024
MIME_EXTENSIONS = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf"}
DOCUMENT_FIELDS = "id,document_type,verification_status,review_notes,created_at"


class License(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    license_number: str = Field(min_length=1, max_length=100)
    expiry_date: date


async def storage(method, path, token, **options):
    headers = {"apikey": settings.supabase_publishable_key, "Authorization": f"Bearer {token}"}
    headers.update(options.pop("headers", {}))
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            return await client.request(method, f"{settings.supabase_url.rstrip('/')}/storage/v1/{path}",
                                        headers=headers, **options)
    except httpx.RequestError:
        raise HTTPException(503, "Private document storage is temporarily unavailable.") from None


@router.get("/evidence")
def evidence(user: CurrentUser = Depends(driver_user), token: str = Depends(get_access_token)):
    condition = {"driver_id": f"eq.{user.id}"}
    license_result = rest("GET", "driver_licenses", token, params={**condition, "select": "expiry_date"})
    documents = rest("GET", "driver_documents", token, params={
        **condition, "select": DOCUMENT_FIELDS, "order": "created_at.desc",
    })
    if not license_result.is_success or not documents.is_success:
        raise HTTPException(502, "Unable to load driver evidence.")
    return {"license": next(iter(license_result.json()), None), "documents": documents.json()}


@router.put("/license")
def save_license(data: License, user: CurrentUser = Depends(driver_user), token: str = Depends(get_access_token)):
    if data.expiry_date < date.today():
        raise HTTPException(422, "Enter an unexpired driving licence.")
    response = rest("POST", "driver_licenses", token,
                    params={"on_conflict": "driver_id", "select": "expiry_date"},
                    prefer="resolution=merge-duplicates,return=representation",
                    json={"driver_id": user.id, "license_number": data.license_number,
                          "expiry_date": data.expiry_date.isoformat()})
    if response.status_code == 409:
        raise HTTPException(409, "This licence number could not be saved. Check the number or contact support.")
    if not response.is_success:
        raise HTTPException(502, "Unable to save the licence.")
    return response.json()[0]


def matches_type(data, mime):
    return {
        "image/jpeg": data.startswith(b"\xff\xd8\xff"),
        "image/png": data.startswith(b"\x89PNG\r\n\x1a\n"),
        "image/webp": data[:4] == b"RIFF" and data[8:12] == b"WEBP",
        "application/pdf": data.startswith(b"%PDF-"),
    }[mime]


@router.post("/identity/{kind}", status_code=201)
async def upload_identity(kind: Literal["nic", "passport"], request: Request,
                          user: CurrentUser = Depends(driver_user), token: str = Depends(get_access_token)):
    mime = request.headers.get("content-type", "").split(";")[0].lower()
    if mime not in MIME_EXTENSIONS:
        raise HTTPException(415, "Upload a PDF, JPEG, PNG or WebP identity document.")
    content = bytearray()
    async for chunk in request.stream():
        if len(content) + len(chunk) > MAX_BYTES:
            raise HTTPException(413, "Identity documents must be no larger than 10 MB.")
        content.extend(chunk)
    if not matches_type(content, mime):
        raise HTTPException(415, "The file contents do not match the selected file type.")
    key = f"{user.id}/driver/{kind}/{uuid4()}.{MIME_EXTENSIONS[mime]}"
    path = f"object/{BUCKET}/{quote(key)}"
    uploaded = await storage("POST", path, token, headers={"Content-Type": mime}, content=bytes(content))
    if not uploaded.is_success:
        raise HTTPException(502, "Unable to upload the document to private storage.")
    recorded = await run_in_threadpool(rest, "POST", "driver_documents", token,
                                       params={"select": DOCUMENT_FIELDS},
                                       json={"driver_id": user.id, "document_type": kind, "storage_path": key})
    if not recorded.is_success:
        if 400 <= recorded.status_code < 500:
            try:
                await storage("DELETE", f"object/{BUCKET}", token, json={"prefixes": [key]})
            except HTTPException:
                pass
        raise HTTPException(502, "The uploaded document could not be registered.")
    return recorded.json()[0]
