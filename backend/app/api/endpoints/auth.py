from datetime import timedelta
from typing import Any
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from bson import ObjectId
from app.schemas.user import UserCreate, UserOut, Token, UserInDB
from app.api import deps
from app.core import security
from app.core.config import settings
from app.db.mongodb import get_user_collection

router = APIRouter()

@router.post("/register", response_model=UserOut)
async def register(user_in: UserCreate) -> Any:
    collection = get_user_collection()
    user = await collection.find_one({"email": user_in.email})
    if user:
        raise HTTPException(
            status_code=400,
            detail="The user with this username already exists in the system",
        )
        
    user_dict = user_in.model_dump()
    user_dict["hashed_password"] = security.get_password_hash(user_dict.pop("password"))
    
    result = await collection.insert_one(user_dict)
    
    user_out = user_dict
    user_out["id"] = str(result.inserted_id)
    return UserOut(**user_out)

@router.post("/login", response_model=Token)
async def login(form_data: OAuth2PasswordRequestForm = Depends()) -> Any:
    # We log in by email, so we map 'form_data.username' to 'email'
    collection = get_user_collection()
    user_dict = await collection.find_one({"email": form_data.username})
    if not user_dict:
        raise HTTPException(status_code=400, detail="Incorrect email or password")
        
    user_dict["_id"] = str(user_dict["_id"])
    user = UserInDB(**user_dict)
    if not security.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect email or password")
        
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return {
        "access_token": security.create_access_token(
            user.id, expires_delta=access_token_expires
        ),
        "token_type": "bearer",
        "role": user.role,
        "name": user.name
    }
