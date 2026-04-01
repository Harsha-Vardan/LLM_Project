from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from pydantic import ValidationError
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
from app.core.config import settings
from app.schemas.user import TokenData, UserOut
from app.db.mongodb import get_user_collection

reusable_oauth2 = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/auth/login"
)

async def get_current_user(token: str = Depends(reusable_oauth2)) -> UserOut:
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
        )
        token_data = TokenData(id=payload.get("sub"))
        if token_data.id is None:
            raise credentials_exception()
    except (JWTError, ValidationError):
        raise credentials_exception()
        
    collection = get_user_collection()
    user = await collection.find_one({"_id": ObjectId(token_data.id)})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    user["id"] = str(user["_id"])
    return UserOut(**user)

def credentials_exception():
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

async def get_current_teacher(current_user: UserOut = Depends(get_current_user)) -> UserOut:
    if current_user.role != "TEACHER":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions"
        )
    return current_user

async def get_current_student(current_user: UserOut = Depends(get_current_user)) -> UserOut:
    if current_user.role != "STUDENT":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions"
        )
    return current_user
