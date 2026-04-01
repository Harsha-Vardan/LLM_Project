import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "Smart Classroom AI"
    API_V1_STR: str = "/api/v1"
    
    # JWT Config
    SECRET_KEY: str = os.getenv("SECRET_KEY", "your-super-secret-key-development-only")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7 # 7 Days
    
    # MongoDB
    MONGODB_URL: str = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
    DATABASE_NAME: str = "smart_classroom_db"
    
    # AI Config
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "AIzaSyDqmXD6D3kGVxG8O4rBOwd1sw8V0StlVnM")
    
    # Celery & Redis Config
    CELERY_BROKER_URL: str = os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/0")
    CELERY_RESULT_BACKEND: str = os.getenv("CELERY_RESULT_BACKEND", "redis://localhost:6379/0")

settings = Settings()
