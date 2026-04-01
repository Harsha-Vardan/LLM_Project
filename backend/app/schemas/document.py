from typing import Optional, List, Any
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime

class QuizQuestion(BaseModel):
    question: str
    options: List[str]
    answer: str

class DescriptiveQuestion(BaseModel):
    question: str
    suggested_answer: str
    key_points: List[str]

class QuizData(BaseModel):
    questions: List[QuizQuestion]
    descriptive_questions: Optional[List[DescriptiveQuestion]] = None

class DocumentBase(BaseModel):
    filename: str
    classroom_id: str
    delay_minutes: int

class DocumentCreate(DocumentBase):
    pass

class DocumentInDB(DocumentBase):
    id: str = Field(alias="_id")
    uploaded_at: datetime
    unlock_time: datetime
    status: str = "PENDING"
    summary: Optional[str] = None
    quiz_data: Optional[QuizData] = None
    completed_by: List[str] = Field(default_factory=list)

class DocumentOut(DocumentBase):
    id: str
    uploaded_at: datetime
    unlock_time: datetime
    status: str
    summary: Optional[str] = None
    quiz_data: Optional[QuizData] = None
    completed_by: List[str] = Field(default_factory=list)
    
    model_config = ConfigDict(populate_by_name=True)
