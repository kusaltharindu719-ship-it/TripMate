"""TripMate provider image management. Uses user JWT, existing RLS and storage."""
from io import BytesIO
from uuid import uuid4

import httpx
from PIL import Image, UnidentifiedImageError
from fastapi import APIRouter, Depends, File, Form, HTTPException, Path, UploadFile
from app.core.config import get_settings
from app.core.security import CurrentUser, get_access_token, require_roles
from app.api.accommodation_owner import require_owned_accommodation
from app.api.restaurant_owner import verify_restaurant_ownership
from app.api.provider_extensions import db, eq
from app.api.provider_amenities import owned_room

router = APIRouter(prefix='/provider', tags=['Provider Images'])
settings = get_settings()
acc_owner = require_roles('accommodation_owner')
rest_owner = require_roles('restaurant_owner')
BUCKET = 'tripmate-public-media'
LIMIT = 10 * 1024 * 1024
BASE = settings.supabase_url.rstrip('/') + '/storage/v1'
FORMATS = {'image/jpeg': ('JPEG', 'jpg'), 'image/png': ('PNG', 'png'), 'image/webp': ('WEBP', 'webp')}


def storage(method, token, path, **kwargs):
    headers = {'apikey': settings.supabase_publishable_key, 'Authorization': f'Bearer {token}'}
    headers.update(kwargs.pop('headers', {}))
    try:
        response = httpx.request(method, BASE + path, headers=headers, timeout=30, **kwargs)
    except httpx.RequestError as exc:
        raise HTTPException(502, 'Storage unavailable') from exc
    if response.is_error:
        raise HTTPException(403 if response.status_code == 403 else 502, 'Storage request failed')
    return response


def clean_image(file):
    if file.content_type not in FORMATS:
        raise HTTPException(415, 'Only JPEG, PNG and WEBP are allowed')
    raw = file.file.read(LIMIT + 1)
    if not raw or len(raw) > LIMIT:
        raise HTTPException(413, 'Image must be nonempty and at most 10 MB')
    fmt, ext = FORMATS[file.content_type]
    try:
        with Image.open(BytesIO(raw)) as image:
            if image.format != fmt or image.width * image.height > 25_000_000 or getattr(image, 'is_animated', False):
                raise HTTPException(422, 'Unsupported image content or dimensions')
            image.load()
            clean = image.convert('RGB' if fmt == 'JPEG' else 'RGBA')
            output = BytesIO()
            clean.save(output, format=fmt)
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as exc:
        raise HTTPException(422, 'Invalid image file') from exc
    data = output.getvalue()
    if len(data) > LIMIT:
        raise HTTPException(413, 'Processed image exceeds 10 MB')
    return data, ext


def remove_object(token, key):
    storage('DELETE', token, f'/object/{BUCKET}', json={'prefixes': [key]})


def upload(table, fk, entity_id, prefix, token, file, display_order):
    data, ext = clean_image(file)
    key = f'{prefix}/{uuid4().hex}.{ext}'
    storage('POST', token, f'/object/{BUCKET}/{key}', content=data,
            headers={'Content-Type': file.content_type, 'x-upsert': 'false'})
    url = f'{BASE}/object/public/{BUCKET}/{key}'
    try:
        rows = db('POST', table, token, data={fk: entity_id, 'image_url': url, 'display_order': display_order})
        if not rows:
            raise HTTPException(502, 'Image record not returned')
    except Exception:
        # Do not delete on ambiguous DB failure: insert may have committed.
        # Reconcile orphan objects separately rather than breaking saved links.
        raise
    return rows[0]


def listing(table, fk, entity_id, token):
    return db('GET', table, token, {**eq(**{fk: entity_id}), 'order': 'display_order.asc,id.asc'})


def delete_image(table, fk, entity_id, image_id, prefix, token):
    filters = eq(id=image_id, **{fk: entity_id})
    rows = db('DELETE', table, token, filters)
    if not rows:
        raise HTTPException(404, 'Image not found')
    url = rows[0].get('image_url', '')
    base = f'{BASE}/object/public/{BUCKET}/'
    key = url[len(base):] if url.startswith(base) else ''
    # Only delete objects created under the exact owned entity folder.
    import re
    if not re.fullmatch(re.escape(prefix) + r'/[0-9a-f]{32}\.(jpg|png|webp)', key):
        return {'message': 'Image record removed', 'storage_deleted': False}
    try:
        remove_object(token, key)
    except HTTPException:
        return {'message': 'Image record removed; storage cleanup pending', 'storage_deleted': False}
    return {'message': 'Image removed', 'storage_deleted': True}


@router.get('/accommodations/{accommodation_id}/images')
def property_images(accommodation_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(acc_owner)):
    require_owned_accommodation(accommodation_id, user, token)
    return listing('accommodation_images', 'accommodation_id', accommodation_id, token)


@router.post('/accommodations/{accommodation_id}/images', status_code=201)
def add_property_image(accommodation_id: int = Path(gt=0), file: UploadFile = File(...), display_order: int = Form(0, ge=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(acc_owner)):
    require_owned_accommodation(accommodation_id, user, token)
    return upload('accommodation_images', 'accommodation_id', accommodation_id, f'{user.id}/accommodations/{accommodation_id}/property', token, file, display_order)


@router.delete('/accommodations/{accommodation_id}/images/{image_id}')
def remove_property_image(accommodation_id: int = Path(gt=0), image_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(acc_owner)):
    require_owned_accommodation(accommodation_id, user, token)
    return delete_image('accommodation_images', 'accommodation_id', accommodation_id, image_id, f'{user.id}/accommodations/{accommodation_id}/property', token)


@router.get('/accommodations/{accommodation_id}/room-types/{room_id}/images')
def room_images(accommodation_id: int = Path(gt=0), room_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(acc_owner)):
    owned_room(accommodation_id, room_id, user, token)
    return listing('room_images', 'room_type_id', room_id, token)


@router.post('/accommodations/{accommodation_id}/room-types/{room_id}/images', status_code=201)
def add_room_image(accommodation_id: int = Path(gt=0), room_id: int = Path(gt=0), file: UploadFile = File(...), display_order: int = Form(0, ge=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(acc_owner)):
    owned_room(accommodation_id, room_id, user, token)
    return upload('room_images', 'room_type_id', room_id, f'{user.id}/accommodations/{accommodation_id}/rooms/{room_id}', token, file, display_order)


@router.delete('/accommodations/{accommodation_id}/room-types/{room_id}/images/{image_id}')
def remove_room_image(accommodation_id: int = Path(gt=0), room_id: int = Path(gt=0), image_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(acc_owner)):
    owned_room(accommodation_id, room_id, user, token)
    return delete_image('room_images', 'room_type_id', room_id, image_id, f'{user.id}/accommodations/{accommodation_id}/rooms/{room_id}', token)


@router.get('/restaurants/{restaurant_id}/images')
def restaurant_images(restaurant_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(rest_owner)):
    verify_restaurant_ownership(restaurant_id, user, token)
    return listing('restaurant_images', 'restaurant_id', restaurant_id, token)


@router.post('/restaurants/{restaurant_id}/images', status_code=201)
def add_restaurant_image(restaurant_id: int = Path(gt=0), file: UploadFile = File(...), display_order: int = Form(0, ge=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(rest_owner)):
    verify_restaurant_ownership(restaurant_id, user, token)
    return upload('restaurant_images', 'restaurant_id', restaurant_id, f'{user.id}/restaurants/{restaurant_id}', token, file, display_order)


@router.delete('/restaurants/{restaurant_id}/images/{image_id}')
def remove_restaurant_image(restaurant_id: int = Path(gt=0), image_id: int = Path(gt=0), token: str = Depends(get_access_token), user: CurrentUser = Depends(rest_owner)):
    verify_restaurant_ownership(restaurant_id, user, token)
    return delete_image('restaurant_images', 'restaurant_id', restaurant_id, image_id, f'{user.id}/restaurants/{restaurant_id}', token)
