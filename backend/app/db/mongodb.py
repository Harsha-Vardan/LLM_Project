from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import settings
import logging

class Database:
    client: AsyncIOMotorClient = None

db = Database()

async def connect_to_mongo():
    logging.info("Connecting to MongoDB...")
    db.client = AsyncIOMotorClient(settings.MONGODB_URL)
    logging.info("Connected to MongoDB!")

async def close_mongo_connection():
    logging.info("Closing MongoDB connection...")
    db.client.close()
    logging.info("Closed MongoDB connection!")

def get_database():
    return db.client[settings.DATABASE_NAME]
    
def get_user_collection():
    return get_database()["users"]

def get_classroom_collection():
    return get_database()["classrooms"]

def get_document_collection():
    return get_database()["documents"]
