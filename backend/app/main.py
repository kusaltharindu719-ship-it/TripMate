from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.accommodation_owner import router as accommodation_owner_router
from app.api.admin import router as admin_router
from app.api.auth import router as auth_router
from app.api.traveler import router as traveler_router
from app.api.restaurant import router as restaurant_router
from app.api.driver import router as driver_router
from app.api.transport import router as transport_router
from app.api.restaurant_owner import router as restaurant_owner_router
from app.api.provider_verification import router as provider_verification_router
from app.api.driver_evidence import router as driver_evidence_router
from app.core.config import get_settings


app = FastAPI(
    title="TripMate API",
    description="Backend API for the TripMate travel platform",
    version="1.0.0",
)


# =========================
# CORS
# =========================

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =========================
# ROUTERS
# =========================

app.include_router(auth_router)
app.include_router(traveler_router)
app.include_router(restaurant_router)
app.include_router(driver_router)
app.include_router(transport_router)
app.include_router(restaurant_owner_router)
app.include_router(accommodation_owner_router)
app.include_router(admin_router)
app.include_router(provider_verification_router)
app.include_router(driver_evidence_router)


# =========================
# ROOT
# =========================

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
