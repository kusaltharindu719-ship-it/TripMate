from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from datetime import datetime, timezone
import httpx
from app.core.config import get_settings
from app.core.security import CurrentUser, get_access_token, require_roles
from app.api.provider_verification import require_approved_provider

router = APIRouter(tags=["Transport"])
settings = get_settings()

def user_headers(token: str):
    return {
        "apikey": settings.supabase_publishable_key,
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }

# Data Models
class TransportRequestCreate(BaseModel):
    luggage_count: int = Field(default=0, ge=0)

class OpenTransportRequest(BaseModel):
    route_distance_km: float = Field(..., gt=0)
    estimated_duration_minutes: int = Field(..., gt=0)
    bidding_deadline: datetime
    luggage_count: int = Field(default=0, ge=0)

class BidCreate(BaseModel):
    vehicle_id: int
    bid_amount: float
    currency: str
    message: str = None

# Tracking module validation[cite: 6]
class LocationUpdate(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    accuracy_meters: float = 0.0
    speed_kmh: float = 0.0
    heading_degrees: float = 0.0

# 1. POST /traveler/trips/{trip_id}/transport-requests[cite: 5]
@router.post("/traveler/trips/{trip_id}/transport-requests")
def create_transport_request(
    trip_id: int,
    payload: TransportRequestCreate,
    current_user: CurrentUser = Depends(require_roles("traveler")),
    token: str = Depends(get_access_token)
):
    data = {
    "trip_id": trip_id,
    "traveler_id": current_user.id,
    "luggage_count": payload.luggage_count,
    "status": "draft"
}
    response = httpx.post(
        f"{settings.supabase_url}/rest/v1/transport_requests",
        headers=user_headers(token),
        json=data,
        timeout=10.0
    )
    if response.status_code >= 400:
        raise HTTPException(status_code=response.status_code, detail="Failed to create request")
    return response.json()[0]

@router.post("/traveler/transport-requests/{request_id}/open")
def open_transport_request(
    request_id: int,
    payload: OpenTransportRequest,
    current_user: CurrentUser = Depends(require_roles("traveler")),
    token: str = Depends(get_access_token)
):
    if payload.bidding_deadline.tzinfo is None or payload.bidding_deadline <= datetime.now(timezone.utc):
        raise HTTPException(status_code=422, detail="Bidding deadline must be in the future with a time zone")
    response = httpx.post(
        f"{settings.supabase_url}/rest/v1/rpc/open_transport_request",
        headers=user_headers(token),
        json={
            "p_request_id": request_id,
            "p_route_distance_km": payload.route_distance_km,
            "p_estimated_duration_minutes": payload.estimated_duration_minutes,
            "p_bidding_deadline": payload.bidding_deadline.isoformat(),
            "p_luggage_count": payload.luggage_count
        },
        timeout=10.0
    )

    if response.status_code >= 400:
        raise HTTPException(
            status_code=response.status_code,
            detail="Could not open transport request"
        )

    return response.json()

# 2. GET /traveler/transport-requests[cite: 5]
@router.get("/traveler/transport-requests")
def get_traveler_requests(
    current_user: CurrentUser = Depends(require_roles("traveler")),
    token: str = Depends(get_access_token)
):
    response = httpx.get(
        f"{settings.supabase_url}/rest/v1/transport_requests?traveler_id=eq.{current_user.id}",
        headers=user_headers(token),
        timeout=10.0
    )
    if response.status_code >= 400:
        raise HTTPException(status_code=response.status_code, detail="Failed to fetch requests")
    return response.json()

# 3. GET /driver/transport-requests/open[cite: 5]
@router.get("/driver/transport-requests/open", dependencies=[Depends(require_approved_provider)])
def get_open_requests(
    current_user: CurrentUser = Depends(require_roles("driver")),
    token: str = Depends(get_access_token)
):
    response = httpx.get(
        f"{settings.supabase_url}/rest/v1/transport_requests?status=eq.open",
        headers=user_headers(token),
        timeout=10.0
    )
    if response.status_code >= 400:
        raise HTTPException(status_code=response.status_code, detail="Failed to fetch open requests")
    return response.json()

# 4. POST /driver/transport-requests/{request_id}/bids[cite: 5]
@router.post("/driver/transport-requests/{request_id}/bids", dependencies=[Depends(require_approved_provider)])
def submit_bid(
    request_id: int,
    payload: BidCreate,
    current_user: CurrentUser = Depends(require_roles("driver")),
    token: str = Depends(get_access_token)
):
    data = payload.dict()
    data.update({
        "transport_request_id": request_id,
        "driver_id": current_user.id,
        "status": "pending"
    })
    response = httpx.post(
        f"{settings.supabase_url}/rest/v1/driver_bids",
        headers=user_headers(token),
        json=data,
        timeout=10.0
    )
    if response.status_code >= 400:
        raise HTTPException(status_code=response.status_code, detail="Failed to submit bid")
    return response.json()[0]

# 5. POST /driver/bids/{bid_id}/withdraw[cite: 5]
@router.post("/driver/bids/{bid_id}/withdraw")
def withdraw_bid(
    bid_id: int,
    current_user: CurrentUser = Depends(require_roles("driver")),
    token: str = Depends(get_access_token)
):
    # RPC pattern[cite: 5, 6]
    rpc_response = httpx.post(
        f"{settings.supabase_url}/rest/v1/rpc/withdraw_driver_bid",
        headers=user_headers(token),
        json={"p_bid_id": bid_id},
        timeout=10.0
    )
    if rpc_response.status_code >= 400:
        raise HTTPException(status_code=rpc_response.status_code, detail="Could not withdraw bid")
    return {"status": "success", "message": "Bid withdrawn"}

# 6. GET /traveler/transport-requests/{request_id}/bids[cite: 5]
@router.get("/traveler/transport-requests/{request_id}/bids")
def get_bids_for_request(
    request_id: int,
    current_user: CurrentUser = Depends(require_roles("traveler")),
    token: str = Depends(get_access_token)
):
    response = httpx.get(
        f"{settings.supabase_url}/rest/v1/driver_bids?transport_request_id=eq.{request_id}",
        headers=user_headers(token),
        timeout=10.0
    )
    if response.status_code >= 400:
        raise HTTPException(status_code=response.status_code, detail="Failed to fetch bids")
    return response.json()

# 7. POST /traveler/transport-requests/{request_id}/accept-bid/{bid_id}[cite: 5]
@router.post("/traveler/transport-requests/{request_id}/accept-bid/{bid_id}")
def accept_bid(
    request_id: int,
    bid_id: int,
    current_user: CurrentUser = Depends(require_roles("traveler")),
    token: str = Depends(get_access_token)
):
    # RPC pattern[cite: 5, 6]
    rpc_response = httpx.post(
        f"{settings.supabase_url}/rest/v1/rpc/accept_driver_bid",
        headers=user_headers(token),
        json={
            "p_request_id": request_id,
            "p_bid_id": bid_id
        },
        timeout=10.0
    )
    if rpc_response.status_code >= 400:
        raise HTTPException(status_code=rpc_response.status_code, detail="Could not accept bid")
    return {"status": "success", "message": "Bid accepted"}

# 8. GET /transport-requests/{request_id}[cite: 5]
@router.get("/transport-requests/{request_id}")
def get_request_details(
    request_id: int,
    current_user: CurrentUser = Depends(require_roles("traveler", "driver")),
    token: str = Depends(get_access_token),
):
    response = httpx.get(
        f"{settings.supabase_url}/rest/v1/transport_requests?id=eq.{request_id}",
        headers=user_headers(token),
        timeout=10.0
    )
    if response.status_code >= 400 or not response.json():
        raise HTTPException(status_code=404, detail="Request not found")
    return response.json()[0]

# 9. POST /driver/transport-requests/{request_id}/location[cite: 5]
@router.post("/driver/transport-requests/{request_id}/location")
def submit_location(
    request_id: int,
    payload: LocationUpdate,
    current_user: CurrentUser = Depends(require_roles("driver")),
    token: str = Depends(get_access_token)
):
    # RPC pattern[cite: 5, 6]
    rpc_response = httpx.post(
        f"{settings.supabase_url}/rest/v1/rpc/submit_transport_location",
        headers=user_headers(token),
        json={
            "p_transport_request_id": request_id,
            "p_latitude": payload.latitude,
            "p_longitude": payload.longitude,
            "p_accuracy_meters": payload.accuracy_meters,
            "p_speed_kmh": payload.speed_kmh,
            "p_heading_degrees": payload.heading_degrees,
            "p_recorded_at": datetime.utcnow().isoformat()
        },
        timeout=10.0
    )
    if rpc_response.status_code >= 400:
        raise HTTPException(status_code=rpc_response.status_code, detail="Could not submit location")
    return {"status": "success", "message": "Location updated"}

# 10. GET /traveler/transport-requests/{request_id}/location[cite: 5]
@router.get("/traveler/transport-requests/{request_id}/location")
def get_transport_location(
    request_id: int,
    current_user: CurrentUser = Depends(require_roles("traveler")),
    token: str = Depends(get_access_token)
):
    response = httpx.get(
        f"{settings.supabase_url}/rest/v1/current_transport_locations?transport_request_id=eq.{request_id}",
        headers=user_headers(token),
        timeout=10.0
    )
    if response.status_code >= 400:
        raise HTTPException(status_code=response.status_code, detail="Failed to fetch location")
    return response.json()
