import os
import json
import asyncio
from celery import Celery
import google.generativeai as genai
from bson import ObjectId
import fitz
from docx import Document

from app.core.config import settings
from app.db.mongodb import db, connect_to_mongo, close_mongo_connection, get_document_collection

celery_app = Celery(
    "smart_classroom_worker",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND
)

# Configure Gemini
genai.configure(api_key=settings.GEMINI_API_KEY)

def extract_text(file_path: str, filename: str) -> str:
    ext = os.path.splitext(filename)[1].lower()
    text = ""
    try:
        if ext == '.pdf':
            try:
                doc = fitz.open(file_path)
                for page in doc:
                    page_text = page.get_text()
                    if page_text:
                        text += page_text + "\n"
                doc.close()
            except Exception as e:
                print(f"Local PDF extraction failed: {e}")

            if len(text.strip()) < 50:
                print("PDF appears to contain little extractable text. Using Gemini OCR fallback...")
                uploaded_file = genai.upload_file(file_path, mime_type="application/pdf")
                import time
                try:
                    # Wait for processing
                    while uploaded_file.state.name == "PROCESSING":
                        print("Waiting for Gemini to process the PDF...")
                        time.sleep(2)
                        uploaded_file = genai.get_file(uploaded_file.name)
                        
                    if uploaded_file.state.name == "FAILED":
                        raise Exception("Gemini File API failed to process the document.")

                    model = genai.GenerativeModel("gemini-2.5-flash")
                    response = model.generate_content([uploaded_file, "Extract all the text completely from this document verbatim. Return ONLY the extracted text with no other explanations."])
                    text = response.text
                finally:
                    genai.delete_file(uploaded_file.name)
        elif ext in ['.docx', '.doc']:
            doc = Document(file_path)
            for para in doc.paragraphs:
                text += para.text + "\n"
        else:
            with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                text = f.read()
    except Exception as e:
        print(f"Error extracting text from {filename}: {e}")
    return text

def generate_summary(text: str) -> str:
    model = genai.GenerativeModel("gemini-2.5-flash")
    prompt = f"Please provide a concise but comprehensive summary of the following document. Focus on key learning concepts:\n\n{text[:15000]}"
    response = model.generate_content(prompt)
    return response.text

def generate_quiz(text: str) -> dict:
    model = genai.GenerativeModel("gemini-2.5-flash", generation_config={"response_mime_type": "application/json"})
    prompt = f"""
    Based on the following document, create a comprehensive quiz containing:
    1. exactly 5 multiple-choice questions
    2. exactly 5 descriptive (short-answer) questions. For descriptive questions, include a suggested answer and an array of 3-4 key points/keywords that a student MUST mention for their answer to be considered correct.

    Return ONLY a valid JSON object matching this schema:
    {{
        "questions": [
            {{
                "question": "The question text",
                "options": ["Option A", "Option B", "Option C", "Option D"],
                "answer": "Option B"
            }}
        ],
        "descriptive_questions": [
            {{
                "question": "The descriptive question text",
                "suggested_answer": "A detailed model answer for grading.",
                "key_points": ["Mentions X", "Explains relationship between Y and Z", "Uses keyword W"]
            }}
        ]
    }}
    
    Document Text:
    {text[:15000]}
    """
    response = model.generate_content(prompt)
    try:
        return json.loads(response.text)
    except Exception as e:
        print(f"Failed to parse quiz json: {e}")
        return {"questions": []}

async def async_process_document(doc_id: str, file_path: str, filename: str):
    is_external = False
    if db.client is None:
        is_external = True
        await connect_to_mongo()
        
    try:
        collection = get_document_collection()
        print(f"Processing document {doc_id}...")
    
        # 1. Extract Text
        content = extract_text(file_path, filename)
        if not content.strip():
            await collection.update_one({"_id": ObjectId(doc_id)}, {"$set": {"status": "FAILED_EXTRACTION"}})
            return
            
        print("Text extracted. Starting LLM generation...")
        
        # 2. Generate Summary
        summary = generate_summary(content)
        
        # 3. Generate Quiz
        quiz_data = generate_quiz(content)
        
        # 4. Update Database
        await collection.update_one(
            {"_id": ObjectId(doc_id)},
            {"$set": {
                "summary": summary,
                "quiz_data": quiz_data,
                "status": "PROCESSED"
            }}
        )
        print(f"Completed processing {doc_id}!")
    except Exception as e:
        print(f"Error processing document {doc_id}: {e}")
        try:
            collection = get_document_collection()
            await collection.update_one({"_id": ObjectId(doc_id)}, {"$set": {"status": "FAILED"}})
        except Exception:
            pass
    finally:
        if is_external:
            await close_mongo_connection()
        # Optionally cleanup local file
        if os.path.exists(file_path):
            os.remove(file_path)

@celery_app.task(name="process_document_task")
def process_document_task(doc_id: str, file_path: str, filename: str):
    asyncio.run(async_process_document(doc_id, file_path, filename))
