from typing import Any, List
from fastapi import APIRouter, Depends, HTTPException, status
from bson import ObjectId
import secrets
import string
from app.schemas.classroom import ClassroomCreate, ClassroomOut
from app.schemas.user import UserOut
from app.api import deps
from app.db.mongodb import get_classroom_collection

router = APIRouter()

def generate_join_code(length=6):
    characters = string.ascii_uppercase + string.digits
    return ''.join(secrets.choice(characters) for _ in range(length))

@router.post("", response_model=ClassroomOut)
async def create_classroom(
    *,
    classroom_in: ClassroomCreate,
    current_user: UserOut = Depends(deps.get_current_teacher),
) -> Any:
    """
    Create a new classroom (Teachers only).
    """
    collection = get_classroom_collection()
    
    classroom_dict = classroom_in.model_dump()
    classroom_dict["teacher_id"] = current_user.id
    classroom_dict["join_code"] = generate_join_code()
    classroom_dict["students"] = []
    
    result = await collection.insert_one(classroom_dict)
    classroom_dict["id"] = str(result.inserted_id)
    
    return ClassroomOut(**classroom_dict)

@router.post("/join/{join_code}", response_model=ClassroomOut)
async def join_classroom(
    *,
    join_code: str,
    current_user: UserOut = Depends(deps.get_current_student),
) -> Any:
    """
    Join a classroom via a join code (Students only).
    """
    collection = get_classroom_collection()
    classroom = await collection.find_one({"join_code": join_code})
    
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")
        
    if current_user.id in classroom.get("students", []):
         raise HTTPException(status_code=400, detail="You are already in this classroom")
         
    await collection.update_one(
        {"_id": classroom["_id"]},
        {"$push": {"students": current_user.id}}
    )
    
    classroom["id"] = str(classroom["_id"])
    return ClassroomOut(**classroom)

@router.get("", response_model=List[ClassroomOut])
async def list_classrooms(
    current_user: UserOut = Depends(deps.get_current_user),
) -> Any:
    """
    List all classrooms the current user is associated with.
    """
    collection = get_classroom_collection()
    if current_user.role == "TEACHER":
         cursor = collection.find({"teacher_id": current_user.id})
    else:
         cursor = collection.find({"students": current_user.id})
         
    classrooms = await cursor.to_list(length=100)
    for c in classrooms:
        c["id"] = str(c["_id"])
        
    return [ClassroomOut(**c) for c in classrooms]

@router.get("/{classroom_id}/students", response_model=List[UserOut])
async def list_classroom_students(
    classroom_id: str,
    current_user: UserOut = Depends(deps.get_current_teacher),
) -> Any:
    """
    List all students inside a specific classroom (Teachers only).
    """
    collection = get_classroom_collection()
    classroom = await collection.find_one({"_id": ObjectId(classroom_id), "teacher_id": current_user.id})
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found or unauthorized")
        
    student_ids = classroom.get("students", [])
    if not student_ids:
        return []
        
    # student_ids contains strings. Convert to ObjectId.
    from app.db.mongodb import get_user_collection
    user_col = get_user_collection()
    
    # student_ids were stored as string from current_user.id, need to query using string or parse to ObjectId
    # Let's check how they were pushed: current_user.id is a string. So we query string or ObjectId accordingly.
    # In auth.py, user.id is stringified. current_user.id is string.
    # We'll map them to ObjectId to query the users collection.
    obj_ids = [ObjectId(sid) for sid in student_ids]
    cursor = user_col.find({"_id": {"$in": obj_ids}})
    students = await cursor.to_list(length=100)
    
    results = []
    for s in students:
        s["id"] = str(s["_id"])
        results.append(UserOut(**s))
        
    return results
