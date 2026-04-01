from fastapi import APIRouter
from app.api.endpoints import auth, classrooms, documents

api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(classrooms.router, prefix="/classrooms", tags=["classrooms"])
api_router.include_router(documents.router, prefix="/documents", tags=["documents"])
