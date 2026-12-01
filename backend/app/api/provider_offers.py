"""Provider offer management using the existing Supabase tables and user RLS."""
from datetime import date
from typing import Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException, Path
from pydantic import BaseModel, ConfigDict, Field, model_validator, ValidationError

from app.core.config import get_settings
from app.core.security import CurrentUser, get_access_token, require_roles
from app.api.accommodation_owner import require_owned_accommodation
from app.api.restaurant_owner import verify_restaurant_ownership

router = APIRouter(prefix="/provider", tags=["Provider Offers"])
settings = get_settings()
OfferType = Literal['percentage', 'fixed_amount', 'special_price', 'package']


class OfferFields(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True, allow_inf_nan=False)
    title: str = Field(min_length=1)
    description: str | None = None
    offer_type: OfferType
    discount_value: float | None = Field(default=None, ge=0)
    start_date: date | None = None
    end_date: date | None = None
    terms_and_conditions: str | None = None
    is_active: bool = True

    @model_validator(mode='after')
    def validate_offer(self):
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError('End date cannot precede start date')
        if self.offer_type == 'percentage' and self.discount_value is not None and self.discount_value > 100:
            raise ValueError('Percentage cannot exceed 100')
        return self


class AccommodationOffer(OfferFields):
    room_type_id: int | None = Field(default=None, gt=0)
    minimum_nights: int | None = Field(default=None, gt=0)


class RestaurantOffer(OfferFields):
    minimum_spend: float | None = Field(default=None, ge=0)


class OfferPatch(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True, allow_inf_nan=False)
    title: str | None = Field(default=None, min_length=1)
    description: str | None = None
    offer_type: OfferType | None = None
    discount_value: float | None = Field(default=None, ge=0)
    start_date: date | None = None
    end_date: date | None = None
    terms_and_conditions: str | None = None
    is_active: bool | None = None


class AccommodationOfferPatch(OfferPatch):
    room_type_id: int | None = Field(default=None, gt=0)
    minimum_nights: int | None = Field(default=None, gt=0)


class RestaurantOfferPatch(OfferPatch):
    minimum_spend: float | None = Field(default=None, ge=0)


def db(method, table, token, params=None, data=None):
    try:
        response = httpx.request(method, f'{settings.supabase_url}/rest/v1/{table}',
            headers={'apikey': settings.supabase_publishable_key,
                     'Authorization': f'Bearer {token}', 'Prefer': 'return=representation'},
            params=params, json=data, timeout=10.0)
    except httpx.RequestError as exc:
        raise HTTPException(502, 'Database unavailable') from exc
    if response.status_code >= 400:
        code = {400: 400, 401: 401, 403: 403, 409: 409}.get(response.status_code, 502)
        raise HTTPException(code, 'Offer database operation failed')
    try:
        rows = response.json()
    except ValueError as exc:
        raise HTTPException(502, 'Invalid database response') from exc
    if not isinstance(rows, list):
        raise HTTPException(502, 'Invalid database response')
    return rows


def one(rows):
    if not rows:
        raise HTTPException(404, 'Offer or resource not found')
    return rows[0]


def filters(parent, parent_id, offer_id=None):
    result = {parent: f'eq.{parent_id}'}
    if offer_id is not None:
        result['id'] = f'eq.{offer_id}'
    return result


def check_room(accommodation_id, room_id, token):
    if room_id is not None:
        one(db('GET', 'room_types', token, {'id': f'eq.{room_id}',
            'accommodation_id': f'eq.{accommodation_id}', 'select': 'id'}))


def update(table, parent, parent_id, offer_id, payload, model, token):
    query = filters(parent, parent_id, offer_id)
    old = one(db('GET', table, token, query))
    changes = payload.model_dump(exclude_unset=True, mode='json')
    if not changes:
        raise HTTPException(422, 'No changes provided')
    merged = {key: old.get(key) for key in model.model_fields if key in old}
    merged.update(changes)
    try:
        validated = model.model_validate(merged)
    except ValidationError as exc:
        raise HTTPException(422, 'Invalid offer fields or date range') from exc
    if parent == 'accommodation_id':
        check_room(parent_id, validated.room_type_id, token)
    return one(db('PATCH', table, token, query, changes))


@router.get('/accommodations/{accommodation_id}/offers')
def list_accommodation_offers(accommodation_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(require_roles('accommodation_owner'))):
    require_owned_accommodation(accommodation_id, user, token)
    return db('GET', 'accommodation_offers', token, {**filters('accommodation_id', accommodation_id), 'order': 'id.desc'})


@router.post('/accommodations/{accommodation_id}/offers', status_code=201)
def create_accommodation_offer(payload: AccommodationOffer, accommodation_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(require_roles('accommodation_owner'))):
    require_owned_accommodation(accommodation_id, user, token)
    check_room(accommodation_id, payload.room_type_id, token)
    return one(db('POST', 'accommodation_offers', token, data={**payload.model_dump(mode='json'), 'accommodation_id': accommodation_id}))


@router.patch('/accommodations/{accommodation_id}/offers/{offer_id}')
def edit_accommodation_offer(payload: AccommodationOfferPatch, accommodation_id: int = Path(gt=0), offer_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(require_roles('accommodation_owner'))):
    require_owned_accommodation(accommodation_id, user, token)
    return update('accommodation_offers', 'accommodation_id', accommodation_id, offer_id, payload, AccommodationOffer, token)


@router.delete('/accommodations/{accommodation_id}/offers/{offer_id}')
def deactivate_accommodation_offer(accommodation_id: int = Path(gt=0), offer_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(require_roles('accommodation_owner'))):
    require_owned_accommodation(accommodation_id, user, token)
    return one(db('PATCH', 'accommodation_offers', token, filters('accommodation_id', accommodation_id, offer_id), {'is_active': False}))


@router.get('/restaurants/{restaurant_id}/offers')
def list_restaurant_offers(restaurant_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(require_roles('restaurant_owner'))):
    verify_restaurant_ownership(restaurant_id, user, token)
    return db('GET', 'restaurant_offers', token, {**filters('restaurant_id', restaurant_id), 'order': 'id.desc'})


@router.post('/restaurants/{restaurant_id}/offers', status_code=201)
def create_restaurant_offer(payload: RestaurantOffer, restaurant_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(require_roles('restaurant_owner'))):
    verify_restaurant_ownership(restaurant_id, user, token)
    return one(db('POST', 'restaurant_offers', token, data={**payload.model_dump(mode='json'), 'restaurant_id': restaurant_id}))


@router.patch('/restaurants/{restaurant_id}/offers/{offer_id}')
def edit_restaurant_offer(payload: RestaurantOfferPatch, restaurant_id: int = Path(gt=0), offer_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(require_roles('restaurant_owner'))):
    verify_restaurant_ownership(restaurant_id, user, token)
    return update('restaurant_offers', 'restaurant_id', restaurant_id, offer_id, payload, RestaurantOffer, token)


@router.delete('/restaurants/{restaurant_id}/offers/{offer_id}')
def deactivate_restaurant_offer(restaurant_id: int = Path(gt=0), offer_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(require_roles('restaurant_owner'))):
    verify_restaurant_ownership(restaurant_id, user, token)
    return one(db('PATCH', 'restaurant_offers', token, filters('restaurant_id', restaurant_id, offer_id), {'is_active': False}))
