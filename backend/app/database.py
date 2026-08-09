import os
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

load_dotenv()

MONGODB_URL = os.getenv("DATABASE_URL", "mongodb://localhost:27017")
DB_NAME = os.getenv("DB_NAME", "inovapass")

# Create a single client instance
client = AsyncIOMotorClient(MONGODB_URL)
db = client[DB_NAME]

# Collections
users_collection = db["users"]
activities_collection = db["activities"]
scans_collection = db["scans"]
bonus_codes_collection = db["bonus_codes"]
milestones_collection = db["milestones"]
desafios_collection = db["desafios"]

async def check_db_connection():
    try:
        # The ismaster command is cheap and does not require auth.
        await db.command("ismaster")
        return True
    except Exception as e:
        print(f"Database connection error: {e}")
        return False
