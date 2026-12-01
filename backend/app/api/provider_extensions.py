"""Additive owner routes; import this router after existing owner routers."""
from datetime import date, time
from typing import Literal
import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from app.core.config import get_settings
from app.core.security import CurrentUser, get_access_token, require_roles
from app.api.accommodation_owner import require_owned_accommodation
from app.api.restaurant_owner import verify_restaurant_ownership

router = APIRouter(prefix='/provider', tags=['Provider extensions'])
settings = get_settings()
accommodation_owner = require_roles('accommodation_owner')
restaurant_owner = require_roles('restaurant_owner')
provider = require_roles('accommodation_owner', 'restaurant_owner')

class Patch(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True, allow_inf_nan=False)

class ProfilePatch(Patch):
    full_name: str | None = Field(default=None, min_length=1)
    phone: str | None = None

class PropertyPatch(Patch):
    name: str | None = Field(default=None, min_length=1)
    description: str | None = None
    address: str | None = Field(default=None, min_length=1)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    phone: str | None = None
    email: str | None = None
    is_active: bool | None = None

class AccommodationPatch(PropertyPatch):
    accommodation_type_id: int | None = Field(default=None, gt=0)
    check_in_time: time | None = None
    check_out_time: time | None = None
    website_url: str | None = None

class RoomPatch(Patch):
    name: str | None = Field(default=None, min_length=1)
    description: str | None = None
    base_price_per_night: float | None = Field(default=None, ge=0)
    max_adults: int | None = Field(default=None, gt=0)
    max_children: int | None = Field(default=None, ge=0)
    max_guests: int | None = Field(default=None, gt=0)
    is_active: bool | None = None

class MenuPatch(Patch):
    name: str | None = Field(default=None, min_length=1)
    price: float | None = Field(default=None, ge=0)
    is_available: bool | None = None
    category_id: int | None = Field(default=None, gt=0)

class CategoryCreate(Patch):
    name: str = Field(min_length=1)
    display_order: int = Field(default=0, ge=0)
    is_active: bool = True

class BuffetPatch(Patch):
    name: str | None = Field(default=None, min_length=1)
    description: str | None = None
    price_per_person: float | None = Field(default=None, ge=0)
    is_available: bool | None = None


def db(method, table, token, params=None, data=None):
    try:
        response = httpx.request(method, f'{settings.supabase_url}/rest/v1/{table}',
            headers={'apikey': settings.supabase_publishable_key, 'Authorization': f'Bearer {token}',
                     'Prefer': 'return=representation'}, params=params, json=data, timeout=10)
    except httpx.RequestError as exc:
        raise HTTPException(502, 'Database unavailable') from exc
    if response.status_code in (401,403):
        raise HTTPException(response.status_code, 'Access denied')
    if response.status_code == 409:
        raise HTTPException(409, 'Conflicting record')
    if response.status_code == 400:
        raise HTTPException(400, 'Invalid data or database constraint')
    if response.is_error:
        raise HTTPException(502, 'Database request failed')
    return response.json() if response.content else []


def changes(payload):
    result = payload.model_dump(mode='json', exclude_unset=True)
    if not result:
        raise HTTPException(422, 'No changes supplied')
    return result


def one(rows):
    if not rows:
        raise HTTPException(404, 'Record not found')
    return rows[0]


def eq(**kwargs):
    return {k:f'eq.{v}' for k,v in kwargs.items()}

@router.get('/profile')
def profile(user: CurrentUser = Depends(provider)):
    return user.model_dump()

@router.patch('/profile')
def update_profile(payload: ProfilePatch, user: CurrentUser = Depends(provider), token: str = Depends(get_access_token)):
    return one(db('PATCH','profiles',token,{**eq(id=user.id),'select':'id,full_name,phone,role'},changes(payload)))

@router.patch('/accommodations/{accommodation_id}')
def update_property(accommodation_id: int, payload: AccommodationPatch, user: CurrentUser = Depends(accommodation_owner), token: str = Depends(get_access_token)):
    require_owned_accommodation(accommodation_id,user,token)
    return one(db('PATCH','accommodations',token,eq(id=accommodation_id,owner_id=user.id),changes(payload)))

@router.patch('/accommodations/{accommodation_id}/room-types/{room_id}')
def update_room(accommodation_id: int, room_id: int, payload: RoomPatch, user: CurrentUser = Depends(accommodation_owner), token: str = Depends(get_access_token)):
    require_owned_accommodation(accommodation_id,user,token)
    filters = eq(id=room_id,accommodation_id=accommodation_id)
    old = one(db('GET','room_types',token,filters))
    data = changes(payload)
    merged = {**old,**data}
    if merged['max_guests'] is None or merged['max_adults'] is None or merged['max_guests'] < merged['max_adults']:
        raise HTTPException(422,'Invalid room capacity')
    return one(db('PATCH','room_types',token,filters,data))

@router.delete('/accommodations/{accommodation_id}/room-types/{room_id}')
def deactivate_room(accommodation_id: int, room_id: int, user: CurrentUser = Depends(accommodation_owner), token: str = Depends(get_access_token)):
    require_owned_accommodation(accommodation_id,user,token)
    return one(db('PATCH','room_types',token,eq(id=room_id,accommodation_id=accommodation_id),{'is_active':False}))

@router.get('/accommodations/{accommodation_id}/room-types/{room_id}/availability')
def availability(accommodation_id: int, room_id: int, start: date, end: date, user: CurrentUser = Depends(accommodation_owner), token: str = Depends(get_access_token)):
    require_owned_accommodation(accommodation_id,user,token)
    one(db('GET','room_types',token,eq(id=room_id,accommodation_id=accommodation_id)))
    if end < start or (end-start).days > 366:
        raise HTTPException(422,'Invalid date range')
    return db('GET','room_availability',token,{**eq(room_type_id=room_id),'and':f'(date.gte.{start},date.lte.{end})','order':'date.asc'})

@router.patch('/restaurants/{restaurant_id}')
def update_restaurant(restaurant_id: int, payload: PropertyPatch, user: CurrentUser = Depends(restaurant_owner), token: str = Depends(get_access_token)):
    verify_restaurant_ownership(restaurant_id,user,token)
    return one(db('PATCH','restaurants',token,eq(id=restaurant_id,owner_id=user.id),changes(payload)))

@router.get('/restaurants/{restaurant_id}/categories')
def categories(restaurant_id: int, user: CurrentUser = Depends(restaurant_owner), token: str = Depends(get_access_token)):
    verify_restaurant_ownership(restaurant_id,user,token)
    return db('GET','food_categories',token,eq(restaurant_id=restaurant_id))

@router.post('/restaurants/{restaurant_id}/categories',status_code=201)
def create_category(restaurant_id: int, payload: CategoryCreate, user: CurrentUser = Depends(restaurant_owner), token: str = Depends(get_access_token)):
    verify_restaurant_ownership(restaurant_id,user,token)
    return one(db('POST','food_categories',token,data={**payload.model_dump(),'restaurant_id':restaurant_id}))

@router.get('/restaurants/{restaurant_id}/menu-items')
def menu(restaurant_id: int, user: CurrentUser = Depends(restaurant_owner), token: str = Depends(get_access_token)):
    verify_restaurant_ownership(restaurant_id,user,token)
    return db('GET','food_items',token,eq(restaurant_id=restaurant_id))

@router.patch('/restaurants/{restaurant_id}/menu-items/{item_id}')
def update_menu(restaurant_id: int, item_id: int, payload: MenuPatch, user: CurrentUser = Depends(restaurant_owner), token: str = Depends(get_access_token)):
    verify_restaurant_ownership(restaurant_id,user,token)
    data = changes(payload)
    if data.get('category_id') is not None:
        one(db('GET','food_categories',token,eq(id=data['category_id'],restaurant_id=restaurant_id)))
    return one(db('PATCH','food_items',token,eq(id=item_id,restaurant_id=restaurant_id),data))

@router.delete('/restaurants/{restaurant_id}/menu-items/{item_id}')
def deactivate_menu(restaurant_id: int, item_id: int, user: CurrentUser = Depends(restaurant_owner), token: str = Depends(get_access_token)):
    verify_restaurant_ownership(restaurant_id,user,token)
    return one(db('PATCH','food_items',token,eq(id=item_id,restaurant_id=restaurant_id),{'is_available':False}))

@router.get('/restaurants/{restaurant_id}/buffets')
def buffets(restaurant_id: int, user: CurrentUser = Depends(restaurant_owner), token: str = Depends(get_access_token)):
    verify_restaurant_ownership(restaurant_id,user,token)
    return db('GET','buffet_packages',token,eq(restaurant_id=restaurant_id))

@router.patch('/restaurants/{restaurant_id}/buffets/{buffet_id}')
def update_buffet(restaurant_id: int, buffet_id: int, payload: BuffetPatch, user: CurrentUser = Depends(restaurant_owner), token: str = Depends(get_access_token)):
    verify_restaurant_ownership(restaurant_id,user,token)
    return one(db('PATCH','buffet_packages',token,eq(id=buffet_id,restaurant_id=restaurant_id),changes(payload)))

@router.delete('/restaurants/{restaurant_id}/buffets/{buffet_id}')
def deactivate_buffet(restaurant_id: int, buffet_id: int, user: CurrentUser = Depends(restaurant_owner), token: str = Depends(get_access_token)):
    verify_restaurant_ownership(restaurant_id,user,token)
    return one(db('PATCH','buffet_packages',token,eq(id=buffet_id,restaurant_id=restaurant_id),{'is_available':False}))

@router.get('/restaurants/{restaurant_id}/opening-hours')
def opening_hours(restaurant_id: int, user: CurrentUser = Depends(restaurant_owner), token: str = Depends(get_access_token)):
    verify_restaurant_ownership(restaurant_id,user,token)
    return db('GET','restaurant_opening_hours',token,{**eq(restaurant_id=restaurant_id),'order':'day_of_week.asc'})

@router.get('/reviews')
def reviews(user: CurrentUser = Depends(provider), token: str = Depends(get_access_token)):
    return db('GET','reviews',token,{**eq(target_provider_user_id=user.id),'select':'id,rating,title,comment,status,provider_reply,created_at','order':'created_at.desc'})
