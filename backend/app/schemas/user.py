from pydantic import BaseModel, EmailStr, Field, ConfigDict
from typing import Optional
from enum import Enum

class RoleEnum(str, Enum):
    TEACHER = "TEACHER"
    STUDENT = "STUDENT"

class UserBase(BaseModel):
    email: EmailStr
    name: str
    role: RoleEnum

class UserCreate(UserBase):
    password: str

class UserInDB(UserBase):
    id: str = Field(alias="_id")
    hashed_password: str

class UserOut(UserBase):
    id: str
    model_config = ConfigDict(populate_by_name=True)
        
class Token(BaseModel):
    access_token: str
    token_type: str
    role: Optional[str] = None
    name: Optional[str] = None

class TokenData(BaseModel):
    id: Optional[str] = None
