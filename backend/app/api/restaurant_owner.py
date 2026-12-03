from datetime import time
from typing import List, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.config import get_settings
from app.core.security import CurrentUser, get_access_token, require_roles
from app.api.provider_verification import require_approved_provider


router = APIRouter(
    prefix="/provider/restaurants",
    tags=["Restaurant Owner"],
    dependencies=[Depends(require_approved_provider)],
)

settings = get_settings()


def user_headers(token: str):
    return {
        "apikey": settings.supabase_publishable_key,
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }


def verify_restaurant_ownership(
    restaurant_id: int,
    current_user: CurrentUser,
    token: str,
):
    response = httpx.get(
        f"{settings.supabase_url}/rest/v1/restaurants",
        headers=user_headers(token),
        params={
            "id": f"eq.{restaurant_id}",
            "owner_id": f"eq.{current_user.id}",
            "select": "id",
        },
        timeout=10.0,
    )

    if response.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to verify restaurant ownership",
        )

    if not response.json():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found or does not belong to this owner",
        )


class RestaurantCreate(BaseModel):
    name: str = Field(..., min_length=1)
    description: Optional[str] = None
    address: str = Field(..., min_length=1)
    is_active: bool = True


class FoodItemCreate(BaseModel):
    name: str = Field(..., min_length=1)
    price: float = Field(..., ge=0)
    currency: str = "LKR"
    is_available: bool = True


class BuffetCreate(BaseModel):
    name: str = Field(..., min_length=1)
    description: Optional[str] = None
    price_per_person: float = Field(..., ge=0)
    currency: str = "LKR"
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    minimum_guests: Optional[int] = Field(default=None, gt=0)
    maximum_guests: Optional[int] = Field(default=None, gt=0)
    is_available: bool = True


class OpeningHourItem(BaseModel):
    day_of_week: int = Field(..., ge=0, le=6)
    opening_time: Optional[time] = None
    closing_time: Optional[time] = None
    is_closed: bool = False


class OpeningHoursUpdate(BaseModel):
    hours: List[OpeningHourItem]


@router.get("/")
def get_my_restaurants(
    current_user: CurrentUser = Depends(
        require_roles("restaurant_owner")
    ),
    token: str = Depends(get_access_token),
):
    response = httpx.get(
        f"{settings.supabase_url}/rest/v1/restaurants",
        headers=user_headers(token),
        params={
            "owner_id": f"eq.{current_user.id}",
            "select": "*",
        },
        timeout=10.0,
    )

    if response.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to fetch restaurants",
        )

    return response.json()


@router.post(
    "/",
    status_code=status.HTTP_201_CREATED,
)
def create_restaurant(
    payload: RestaurantCreate,
    current_user: CurrentUser = Depends(
        require_roles("restaurant_owner")
    ),
    token: str = Depends(get_access_token),
):
    data = payload.model_dump()
    data["owner_id"] = current_user.id

    response = httpx.post(
        f"{settings.supabase_url}/rest/v1/restaurants",
        headers=user_headers(token),
        json=data,
        timeout=10.0,
    )

    if response.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to create restaurant",
        )

    result = response.json()

    if not result:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Restaurant created but no data was returned",
        )

    return result[0]


@router.post(
    "/{restaurant_id}/menu-items",
    status_code=status.HTTP_201_CREATED,
)
def add_menu_item(
    restaurant_id: int,
    payload: FoodItemCreate,
    current_user: CurrentUser = Depends(
        require_roles("restaurant_owner")
    ),
    token: str = Depends(get_access_token),
):
    verify_restaurant_ownership(
        restaurant_id,
        current_user,
        token,
    )

    data = payload.model_dump()
    data["restaurant_id"] = restaurant_id

    response = httpx.post(
        f"{settings.supabase_url}/rest/v1/food_items",
        headers=user_headers(token),
        json=data,
        timeout=10.0,
    )

    if response.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to add menu item",
        )

    result = response.json()

    if not result:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Menu item created but no data was returned",
        )

    return result[0]


@router.post(
    "/{restaurant_id}/buffets",
    status_code=status.HTTP_201_CREATED,
)
def add_buffet(
    restaurant_id: int,
    payload: BuffetCreate,
    current_user: CurrentUser = Depends(
        require_roles("restaurant_owner")
    ),
    token: str = Depends(get_access_token),
):
    verify_restaurant_ownership(
        restaurant_id,
        current_user,
        token,
    )

    if (
        payload.minimum_guests is not None
        and payload.maximum_guests is not None
        and payload.maximum_guests < payload.minimum_guests
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Maximum guests cannot be less than minimum guests",
        )

    data = payload.model_dump(mode="json")
    data["restaurant_id"] = restaurant_id

    response = httpx.post(
        f"{settings.supabase_url}/rest/v1/buffet_packages",
        headers=user_headers(token),
        json=data,
        timeout=10.0,
    )

    if response.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to add buffet",
        )

    result = response.json()

    if not result:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Buffet created but no data was returned",
        )

    return result[0]


@router.put("/{restaurant_id}/opening-hours")
def update_opening_hours(
    restaurant_id: int,
    payload: OpeningHoursUpdate,
    current_user: CurrentUser = Depends(
        require_roles("restaurant_owner")
    ),
    token: str = Depends(get_access_token),
):
    verify_restaurant_ownership(
        restaurant_id,
        current_user,
        token,
    )

    days = [item.day_of_week for item in payload.hours]

    if len(days) != len(set(days)):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Each day can only appear once",
        )

    data = []

    for item in payload.hours:
        row = item.model_dump(mode="json")
        row["restaurant_id"] = restaurant_id
        data.append(row)

    headers = user_headers(token)
    headers["Prefer"] = (
        "resolution=merge-duplicates,return=representation"
    )

    response = httpx.post(
        f"{settings.supabase_url}/rest/v1/restaurant_opening_hours",
        headers=headers,
        params={
            "on_conflict": "restaurant_id,day_of_week",
        },
        json=data,
        timeout=10.0,
    )

    if response.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to update opening hours",
        )

    return response.json()


class RestaurantUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1)
    description: Optional[str] = None
    address: Optional[str] = Field(default=None, min_length=1)
    is_active: Optional[bool] = None


@router.patch("/{restaurant_id}")
def update_restaurant(
    restaurant_id: int,
    payload: RestaurantUpdate,
    current_user: CurrentUser = Depends(
        require_roles("restaurant_owner")
    ),
    token: str = Depends(get_access_token),
):
    verify_restaurant_ownership(
        restaurant_id,
        current_user,
        token,
    )

    data = payload.model_dump(exclude_unset=True)

    if not data:
        raise HTTPException(
            status_code=400,
            detail="No changes provided",
        )

    for field in ("name", "address", "is_active"):
        if field in data and data[field] is None:
            raise HTTPException(
                status_code=422,
                detail=f"{field} cannot be null",
            )

    try:
        response = httpx.patch(
            f"{settings.supabase_url}/rest/v1/restaurants",
            headers=user_headers(token),
            params={
                "id": f"eq.{restaurant_id}",
                "owner_id": f"eq.{current_user.id}",
            },
            json=data,
            timeout=10.0,
        )
    except httpx.RequestError:
        raise HTTPException(
            status_code=502,
            detail="Unable to connect to database",
        )

    if response.status_code >= 400:
        raise HTTPException(
            status_code=400,
            detail="Failed to update restaurant",
        )

    result = response.json()

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Restaurant not found",
        )

    return result[0]

# Append once to restaurant_owner.py. Retain its approval dependency.
# Also call validate_buffet_payload(payload) inside existing add_buffet.


def validate_buffet_payload(payload):
    import math
    if not payload.name.strip():
        raise HTTPException(422, 'Name cannot be blank')
    if not math.isfinite(payload.price_per_person) or payload.price_per_person < 0:
        raise HTTPException(422, 'Invalid price')
    if len(payload.currency) != 3 or not payload.currency.isascii() or not payload.currency.isalpha():
        raise HTTPException(422, 'Currency must contain three letters')
    start, end = payload.start_time, payload.end_time
    if (start is None) != (end is None):
        raise HTTPException(422, 'Supply both buffet times or neither')
    if start is not None and (start.tzinfo is not None or end.tzinfo is not None or end <= start):
        raise HTTPException(422, 'Use local same-day times; end must follow start')
    lo, hi = payload.minimum_guests, payload.maximum_guests
    if lo is not None and hi is not None and hi < lo:
        raise HTTPException(422, 'Maximum guests cannot be less than minimum guests')


@router.get('/{restaurant_id}/buffets')
def get_owner_buffets(restaurant_id: int, current_user: CurrentUser = Depends(require_roles('restaurant_owner')), token: str = Depends(get_access_token)):
    verify_restaurant_ownership(restaurant_id, current_user, token)
    try:
        response = httpx.get(f'{settings.supabase_url}/rest/v1/buffet_packages', headers=user_headers(token), params={'restaurant_id': f'eq.{restaurant_id}', 'select': '*', 'order': 'id.asc'}, timeout=10)
    except httpx.RequestError:
        raise HTTPException(502, 'Database unavailable') from None
    if not response.is_success:
        raise HTTPException(502, 'Unable to load buffets')
    return response.json()


@router.patch('/{restaurant_id}/buffets/{buffet_id}')
def update_owner_buffet(restaurant_id: int, buffet_id: int, payload: BuffetCreate, current_user: CurrentUser = Depends(require_roles('restaurant_owner')), token: str = Depends(get_access_token)):
    # Full editable form required, so cross-field validation is consistent.
    verify_restaurant_ownership(restaurant_id, current_user, token)
    validate_buffet_payload(payload)
    data = payload.model_dump(mode='json')
    data['name'] = data['name'].strip()
    data['currency'] = data['currency'].upper()
    try:
        response = httpx.patch(f'{settings.supabase_url}/rest/v1/buffet_packages', headers=user_headers(token), params={'restaurant_id': f'eq.{restaurant_id}', 'id': f'eq.{buffet_id}'}, json=data, timeout=10)
    except httpx.RequestError:
        raise HTTPException(502, 'Database unavailable') from None
    if not response.is_success:
        raise HTTPException(400, 'Unable to update buffet')
    result = response.json()
    if not result:
        raise HTTPException(404, 'Buffet not found')
    return result[0]


class FoodItemUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1)
    price: Optional[float] = Field(default=None, ge=0, allow_inf_nan=False)
    currency: Optional[str] = Field(default=None, min_length=3, max_length=3)
    is_available: Optional[bool] = None


@router.get('/{restaurant_id}/menu-items')
def get_owner_menu(restaurant_id: int, current_user: CurrentUser = Depends(require_roles('restaurant_owner')), token: str = Depends(get_access_token)):
    verify_restaurant_ownership(restaurant_id, current_user, token)
    try:
        response = httpx.get(f'{settings.supabase_url}/rest/v1/food_items', headers=user_headers(token), params={'restaurant_id': f'eq.{restaurant_id}', 'select': '*', 'order': 'id.asc'}, timeout=10)
    except httpx.RequestError:
        raise HTTPException(502, 'Database unavailable') from None
    if not response.is_success:
        raise HTTPException(502, 'Unable to load menu')
    return response.json()


@router.patch('/{restaurant_id}/menu-items/{item_id}')
def update_owner_menu_item(restaurant_id: int, item_id: int, payload: FoodItemUpdate, current_user: CurrentUser = Depends(require_roles('restaurant_owner')), token: str = Depends(get_access_token)):
    verify_restaurant_ownership(restaurant_id, current_user, token)
    data = payload.model_dump(exclude_unset=True)
    if not data or any(value is None for value in data.values()):
        raise HTTPException(422, 'Provide non-null changes')
    if 'name' in data:
        data['name'] = data['name'].strip()
        if not data['name']:
            raise HTTPException(422, 'Name cannot be blank')
    if 'currency' in data:
        data['currency'] = data['currency'].upper()
        if not data['currency'].isascii() or not data['currency'].isalpha():
            raise HTTPException(422, 'Invalid currency')
    try:
        response = httpx.patch(f'{settings.supabase_url}/rest/v1/food_items', headers=user_headers(token), params={'restaurant_id': f'eq.{restaurant_id}', 'id': f'eq.{item_id}'}, json=data, timeout=10)
    except httpx.RequestError:
        raise HTTPException(502, 'Database unavailable') from None
    if not response.is_success:
        raise HTTPException(400, 'Unable to update menu item')
    result = response.json()
    if not result:
        raise HTTPException(404, 'Menu item not found')
    return result[0]
