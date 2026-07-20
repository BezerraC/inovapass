from fastapi import APIRouter, Depends
from typing import List

from app.database import users_collection
from app.models import UserResponse, serialize_list
from app.auth import get_current_user

router = APIRouter(prefix="/leaderboard", tags=["leaderboard"])

@router.get("", response_model=List[UserResponse])
async def get_leaderboard(current_user: dict = Depends(get_current_user)):
    # Fetch all participants sorted by points descending, then name ascending
    cursor = users_collection.find({"role": "participant"}).sort([
        ("points", -1),
        ("name", 1)
    ])
    
    users = await cursor.to_list(length=100)
    return serialize_list(users)
