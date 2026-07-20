from fastapi import APIRouter, HTTPException, Depends, status
from bson import ObjectId
from datetime import datetime, timedelta
from typing import List

from app.database import users_collection, scans_collection, bonus_codes_collection
from app.models import ManualCreditRequest, MilestoneRedeemRequest, UserAdminResponse, serialize_doc, serialize_list
from app.auth import get_current_admin, get_current_staff_or_admin
from app.routes.scans import recalculate_user_score_and_level

router = APIRouter(prefix="/admin", tags=["admin"])

@router.get("/users", response_model=List[UserAdminResponse])
async def get_all_users_for_admin(current_user: dict = Depends(get_current_staff_or_admin)):
    cursor = users_collection.find()
    users = await cursor.to_list(length=200)
    return serialize_list(users)

@router.post("/credit-points")
async def credit_points_manually(payload: ManualCreditRequest, current_user: dict = Depends(get_current_staff_or_admin)):
    email_lower = payload.email.lower()
    user = await users_collection.find_one({"email": email_lower})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    user_id_str = str(user["_id"])
    
    # Save manual credit record
    await scans_collection.insert_one({
        "user_id": user_id_str,
        "type": "manual",
        "target_id": "admin_credit",
        "target_name": f"Crédito Manual: {payload.reason}",
        "points_awarded": payload.points,
        "scanned_at": datetime.utcnow()
    })
    
    # Recalculate score and level
    total_pts, new_lvl = await recalculate_user_score_and_level(user_id_str)
    
    return {
        "success": True,
        "message": f"Successfully credited {payload.points} points to {user.get('name')}.",
        "current_points": total_pts,
        "level": new_lvl
    }

@router.post("/redeem-milestone")
async def redeem_user_milestone(payload: MilestoneRedeemRequest, current_user: dict = Depends(get_current_staff_or_admin)):
    email_lower = payload.email.lower()
    user = await users_collection.find_one({"email": email_lower})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    current_points = user.get("points", 0)
    
    # Validate points against milestone threshold
    if current_points < payload.points_required:
        raise HTTPException(
            status_code=400, 
            detail=f"User only has {current_points} points. Needs {payload.points_required} to redeem this milestone."
        )
        
    redeemed = user.get("redeemed_milestones", [])
    if payload.points_required in redeemed:
        raise HTTPException(status_code=400, detail="This milestone reward has already been claimed.")
        
    # Append to redeemed array
    await users_collection.update_one(
        {"_id": user["_id"]},
        {"$push": {"redeemed_milestones": payload.points_required}}
    )
    
    return {
        "success": True,
        "message": f"Milestone reward ({payload.points_required} pts) successfully marked as claimed."
    }

@router.post("/bonus-codes", status_code=status.HTTP_201_CREATED)
async def create_bonus_code(
    code: str, 
    points: int, 
    expires_in_hours: int = 24, 
    max_uses: int = 50,
    current_user: dict = Depends(get_current_admin)
):
    code_upper = code.strip().upper()
    
    existing = await bonus_codes_collection.find_one({"code": code_upper})
    if existing:
        raise HTTPException(status_code=400, detail="Bonus code already exists")
        
    new_bonus = {
        "code": code_upper,
        "points": points,
        "max_uses": max_uses,
        "current_uses": 0,
        "expires_at": datetime.utcnow() + timedelta(hours=expires_in_hours),
        "created_at": datetime.utcnow()
    }
    
    await bonus_codes_collection.insert_one(new_bonus)
    
    return {
        "success": True,
        "code": code_upper,
        "points": points,
        "expires_at": new_bonus["expires_at"].isoformat() + "Z"
    }
