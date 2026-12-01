"""Owner-scoped amenities and beds using existing TripMate tables."""
from fastapi import APIRouter, Depends, HTTPException, Path
from pydantic import BaseModel, ConfigDict, Field
from app.core.security import CurrentUser, get_access_token, require_roles
from app.api.accommodation_owner import require_owned_accommodation
from app.api.provider_extensions import db, eq

router = APIRouter(prefix='/provider/accommodations', tags=['Provider Amenities'])
owner = require_roles('accommodation_owner')

class AmenityInput(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)
    amenity_id: int = Field(gt=0)
    details: str | None = Field(default=None, max_length=1000)

class BedInput(BaseModel):
    model_config = ConfigDict(extra='forbid')
    bed_type_id: int = Field(gt=0)
    quantity: int = Field(gt=0)


def owned_room(accommodation_id, room_id, user, token):
    require_owned_accommodation(accommodation_id, user, token)
    if not db('GET', 'room_types', token, {**eq(id=room_id, accommodation_id=accommodation_id), 'select':'id'}):
        raise HTTPException(404, 'Room type not found in this accommodation')


def active_catalog(table, token):
    return db('GET', table, token, {**eq(is_active='true'), 'order':'name.asc'})


def check_catalog(table, item_id, token):
    if not db('GET', table, token, {**eq(id=item_id, is_active='true'), 'select':'id'}):
        raise HTTPException(404, 'Active catalog item not found')


def remove(table, token, **filters):
    rows = db('DELETE', table, token, eq(**filters))
    if not rows:
        raise HTTPException(404, 'Record not found')
    return {'message':'Removed successfully'}

@router.get('/amenity-catalog')
def property_catalog(token: str = Depends(get_access_token), user: CurrentUser = Depends(owner)):
    return active_catalog('accommodation_amenity_catalog', token)

@router.get('/room-amenity-catalog')
def room_catalog(token: str = Depends(get_access_token), user: CurrentUser = Depends(owner)):
    return active_catalog('room_amenity_catalog', token)

@router.get('/bed-types')
def bed_catalog(token: str = Depends(get_access_token), user: CurrentUser = Depends(owner)):
    return active_catalog('bed_types', token)

@router.get('/{accommodation_id}/amenities')
def list_property_amenities(accommodation_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(owner)):
    require_owned_accommodation(accommodation_id, user, token)
    return db('GET', 'accommodation_amenities', token, eq(accommodation_id=accommodation_id))

@router.post('/{accommodation_id}/amenities', status_code=201)
def add_property_amenity(payload: AmenityInput, accommodation_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(owner)):
    require_owned_accommodation(accommodation_id, user, token)
    check_catalog('accommodation_amenity_catalog', payload.amenity_id, token)
    return db('POST', 'accommodation_amenities', token, data={**payload.model_dump(), 'accommodation_id':accommodation_id})

@router.delete('/{accommodation_id}/amenities/{amenity_id}')
def remove_property_amenity(accommodation_id: int = Path(gt=0), amenity_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(owner)):
    require_owned_accommodation(accommodation_id, user, token)
    return remove('accommodation_amenities', token, accommodation_id=accommodation_id, amenity_id=amenity_id)

@router.get('/{accommodation_id}/room-types/{room_id}/amenities')
def list_room_amenities(accommodation_id: int = Path(gt=0), room_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(owner)):
    owned_room(accommodation_id, room_id, user, token)
    return db('GET', 'room_amenities', token, eq(room_type_id=room_id))

@router.post('/{accommodation_id}/room-types/{room_id}/amenities', status_code=201)
def add_room_amenity(payload: AmenityInput, accommodation_id: int = Path(gt=0), room_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(owner)):
    owned_room(accommodation_id, room_id, user, token)
    check_catalog('room_amenity_catalog', payload.amenity_id, token)
    return db('POST', 'room_amenities', token, data={**payload.model_dump(), 'room_type_id':room_id})

@router.delete('/{accommodation_id}/room-types/{room_id}/amenities/{amenity_id}')
def remove_room_amenity(accommodation_id: int = Path(gt=0), room_id: int = Path(gt=0), amenity_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(owner)):
    owned_room(accommodation_id, room_id, user, token)
    return remove('room_amenities', token, room_type_id=room_id, amenity_id=amenity_id)

@router.get('/{accommodation_id}/room-types/{room_id}/beds')
def list_beds(accommodation_id: int = Path(gt=0), room_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(owner)):
    owned_room(accommodation_id, room_id, user, token)
    return db('GET', 'room_beds', token, eq(room_type_id=room_id))

@router.put('/{accommodation_id}/room-types/{room_id}/beds')
def set_bed_quantity(payload: BedInput, accommodation_id: int = Path(gt=0), room_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(owner)):
    owned_room(accommodation_id, room_id, user, token)
    check_catalog('bed_types', payload.bed_type_id, token)
    filters = eq(room_type_id=room_id, bed_type_id=payload.bed_type_id)
    if db('GET', 'room_beds', token, filters):
        rows = db('PATCH', 'room_beds', token, filters, {'quantity':payload.quantity})
        if not rows:
            raise HTTPException(404, 'Bed record not found')
        return rows
    return db('POST', 'room_beds', token, data={**payload.model_dump(), 'room_type_id':room_id})

@router.delete('/{accommodation_id}/room-types/{room_id}/beds/{bed_type_id}')
def remove_bed(accommodation_id: int = Path(gt=0), room_id: int = Path(gt=0), bed_type_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(owner)):
    owned_room(accommodation_id, room_id, user, token)
    return remove('room_beds', token, room_type_id=room_id, bed_type_id=bed_type_id)
