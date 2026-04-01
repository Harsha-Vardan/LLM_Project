from pydantic import BaseModel, Field, ConfigDict
from typing import Optional

class ClassroomBase(BaseModel):
    name: str

class ClassroomCreate(ClassroomBase):
    pass

class ClassroomUpdate(BaseModel):
    name: Optional[str] = None

class ClassroomInDB(ClassroomBase):
    id: str = Field(alias="_id")
    teacher_id: str
    join_code: str

class ClassroomOut(ClassroomBase):
    id: str
    teacher_id: str
    join_code: str
    model_config = ConfigDict(populate_by_name=True)
