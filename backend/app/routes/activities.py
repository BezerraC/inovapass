from fastapi import APIRouter, HTTPException, Depends, status
from bson import ObjectId
from typing import List
import jwt
from datetime import datetime, timedelta
import os

from app.database import activities_collection, scans_collection
from app.models import ActivityCreate, ActivityResponse, serialize_doc, serialize_list
from app.auth import get_current_user, get_current_admin, SECRET_KEY, ALGORITHM

router = APIRouter(prefix="/activities", tags=["activities"])

@router.get("", response_model=List[ActivityResponse])
async def get_activities(current_user: dict = Depends(get_current_user)):
    # Fetch all activities
    cursor = activities_collection.find()
    activities = await cursor.to_list(length=100)
    
    # Fetch user's checked-in activity scans
    user_scans = await scans_collection.find({
        "user_id": current_user["id"],
        "type": "activity"
    }).to_list(length=100)
    
    scanned_activity_ids = {scan["target_id"] for scan in user_scans}
    
    # Map and mark checked_in status
    result = []
    for act in activities:
        serialized = serialize_doc(act)
        serialized["checked_in"] = serialized["id"] in scanned_activity_ids
        result.append(serialized)
        
    return result

@router.post("", response_model=ActivityResponse, status_code=status.HTTP_201_CREATED)
async def create_activity(payload: ActivityCreate, current_user: dict = Depends(get_current_admin)):
    new_activity = payload.dict()
    result = await activities_collection.insert_one(new_activity)
    new_activity["_id"] = result.inserted_id
    return serialize_doc(new_activity)

@router.get("/{activity_id}/qrcode")
async def generate_activity_qrcode(
    activity_id: str, 
    expires_in_minutes: int = 5,
    current_user: dict = Depends(get_current_admin)
):
    # Verify activity exists
    try:
        activity = await activities_collection.find_one({"_id": ObjectId(activity_id)})
        if not activity:
            raise HTTPException(status_code=404, detail="Activity not found")
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid activity ID format")
    
    # Generate token signed with our SECRET_KEY
    payload = {
        "activity_id": activity_id,
        "exp": datetime.utcnow() + timedelta(minutes=expires_in_minutes),
        "type": "activity_attendance"
    }
    
    token = jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
    
    return {
        "activity_title": activity.get("title"),
        "qr_data": f"inova:activity:{token}",
        "expires_at": (datetime.utcnow() + timedelta(minutes=expires_in_minutes)).isoformat() + "Z"
    }
