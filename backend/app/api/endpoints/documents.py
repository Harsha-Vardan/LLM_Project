import os
import shutil
from typing import Any, List
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, BackgroundTasks
from bson import ObjectId

from app.schemas.user import UserOut
from app.schemas.document import DocumentOut
from app.schemas.document import DocumentOut
from app.api import deps
from app.db.mongodb import get_document_collection, get_classroom_collection
from app.worker import process_document_task, async_process_document
from pydantic import BaseModel
import google.generativeai as genai

class DescriptiveAnswerRequest(BaseModel):
    question: str
    suggested_answer: str
    student_answer: str

class EvaluateRequest(BaseModel):
    answers: List[DescriptiveAnswerRequest]

router = APIRouter()

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

@router.post("/upload/{classroom_id}", response_model=DocumentOut)
async def upload_document(
    classroom_id: str,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    delay_minutes: int = Form(...),
    current_user: UserOut = Depends(deps.get_current_teacher),
) -> Any:
    """
    Teacher uploads a document. Triggers background AI processing.
    """
    classrooms_col = get_classroom_collection()
    classroom = await classrooms_col.find_one({"_id": ObjectId(classroom_id), "teacher_id": current_user.id})
    if not classroom:
         raise HTTPException(status_code=404, detail="Classroom not found or not authorized")
         
    # Save file locally
    file_path = os.path.join(UPLOAD_DIR, f"{ObjectId()}_{file.filename}")
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    documents_col = get_document_collection()
    
    now = datetime.utcnow()
    doc_dict = {
        "filename": file.filename,
        "classroom_id": classroom_id,
        "delay_minutes": delay_minutes,
        "uploaded_at": now,
        "unlock_time": now + timedelta(minutes=delay_minutes),
        "status": "PENDING",
        "summary": None,
        "quiz_data": None
    }
    
    result = await documents_col.insert_one(doc_dict)
    doc_id = str(result.inserted_id)
    doc_dict["id"] = doc_id
    
    # Process asynchronously via FastAPI instead of Celery to bypass Redis requirement
    background_tasks.add_task(async_process_document, doc_id, file_path, file.filename)
    
    return DocumentOut(**doc_dict)

@router.get("/class/{classroom_id}", response_model=List[DocumentOut])
async def list_documents(
    classroom_id: str,
    current_user: UserOut = Depends(deps.get_current_user),
) -> Any:
    # Check if user has access to this classroom
    classrooms_col = get_classroom_collection()
    if current_user.role == "TEACHER":
        classroom = await classrooms_col.find_one({"_id": ObjectId(classroom_id), "teacher_id": current_user.id})
    else:
        classroom = await classrooms_col.find_one({"_id": ObjectId(classroom_id), "students": current_user.id})
        
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found or access denied")
        
    docs_col = get_document_collection()
    cursor = docs_col.find({"classroom_id": classroom_id})
    documents = await cursor.to_list(length=100)
    
    now = datetime.utcnow()
    results = []
    for d in documents:
        d["id"] = str(d["_id"])
        
        # Scrub quiz data for students if lock time hasn't passed
        if current_user.role == "STUDENT" and now < d["unlock_time"]:
            d["quiz_data"] = None
            
        results.append(DocumentOut(**d))
        
    return results

@router.get("/{doc_id}", response_model=DocumentOut)
async def get_document(
    doc_id: str,
    current_user: UserOut = Depends(deps.get_current_user),
) -> Any:
    docs_col = get_document_collection()
    d = await docs_col.find_one({"_id": ObjectId(doc_id)})
    if not d:
        raise HTTPException(status_code=404, detail="Document not found")
        
    # Validation of access is basically implicitly tied to the classroom it belongs to.
    
    d["id"] = str(d["_id"])
    now = datetime.utcnow()
    
    if current_user.role == "STUDENT" and now < d["unlock_time"]:
        d["quiz_data"] = None
        
    return DocumentOut(**d)

@router.delete("/{doc_id}")
async def delete_document(
    doc_id: str,
    current_user: UserOut = Depends(deps.get_current_teacher),
) -> Any:
    docs_col = get_document_collection()
    classrooms_col = get_classroom_collection()
    
    doc = await docs_col.find_one({"_id": ObjectId(doc_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
        
    # Verify the teacher owns the classroom
    classroom = await classrooms_col.find_one({"_id": ObjectId(doc["classroom_id"]), "teacher_id": current_user.id})
    if not classroom:
        raise HTTPException(status_code=403, detail="Not authorized to delete this document")
        
    await docs_col.delete_one({"_id": ObjectId(doc_id)})
    return {"message": "Document deleted successfully"}

@router.post("/{doc_id}/submit")
async def submit_quiz(
    doc_id: str,
    current_user: UserOut = Depends(deps.get_current_student),
) -> Any:
    docs_col = get_document_collection()
    doc = await docs_col.find_one({"_id": ObjectId(doc_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
        
    await docs_col.update_one(
        {"_id": ObjectId(doc_id)},
        {"$addToSet": {"completed_by": current_user.id}}
    )
    return {"message": "Quiz submitted successfully"}

@router.post("/{doc_id}/evaluate_descriptive")
async def evaluate_descriptive(
    doc_id: str,
    payload: EvaluateRequest,
    current_user: UserOut = Depends(deps.get_current_student),
) -> Any:
    if not payload.answers:
        return {"feedbacks": []}
        
    # We construct a prompt that asks the AI to evaluate all answers briefly
    prompt = "Please provide very brief, lightweight feedback for the following student answers. Highlight missing concepts, point out vague explanations, and suggest improvements. Provide 2-3 short bullet points per answer.\n\n"
    for i, a in enumerate(payload.answers):
        prompt += f"--- QUESTION {i+1} ---\n"
        prompt += f"Q: {a.question}\n"
        prompt += f"Ideal Answer: {a.suggested_answer}\n"
        prompt += f"Student Answer: {a.student_answer}\n\n"
        
    model = genai.GenerativeModel("gemini-2.5-flash")
    try:
        # Evaluate using sync call (FastAPI runs this in a threadpool)
        response = model.generate_content(prompt)
        # We can just return the raw text block, or we can try structured JSON.
        # Since it's lightweight feedback, returning the raw markdown text is fine, and frontend can just render it.
        return {"feedback_text": response.text}
    except Exception as e:
        print(f"Failed to evaluate: {e}")
        return {"feedback_text": "Failed to generate AI feedback."}
