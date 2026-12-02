from fastapi import FastAPI

from app.api.auth import router as auth_router
from app.api.traveler import router as traveler_router
from app.api.restaurant import router as restaurant_router

from app.api.driver import router as driver_router
from app.api.transport import router as transport_router
from app.api.restaurant_owner import router as restaurant_owner_router

from app.api.provider_amenities import router as provider_amenities_router
from app.api.provider_offers import router as provider_offers_router
from app.api.provider_images import router as provider_images_router
from fastapi.middleware.cors import CORSMiddleware

from app.api.accommodation_owner import (
    router as accommodation_owner_router
)

from app.api.provider_extensions import (
    router as provider_extensions_router
)



app = FastAPI(
    title="TripMate API",
    description="Backend API for the TripMate travel platform",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(auth_router)
app.include_router(traveler_router)
app.include_router(restaurant_router)
app.include_router(driver_router)
app.include_router(transport_router)
app.include_router(restaurant_owner_router)
app.include_router(accommodation_owner_router)
app.include_router(provider_extensions_router)
app.include_router(provider_amenities_router)
app.include_router(provider_offers_router)
app.include_router(provider_images_router)

@app.get("/")
def root():
    return {
        "app": "TripMate API",
        "status": "running",
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
    }