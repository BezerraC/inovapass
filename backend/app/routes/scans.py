from fastapi import APIRouter, HTTPException, Depends, status
from bson import ObjectId
from datetime import datetime, time
import jwt

from app.database import users_collection, activities_collection, scans_collection, bonus_codes_collection, desafios_collection
from app.models import ScanRequest, ScanResponse, BonusCodeClaimRequest, serialize_doc, DesafioSubmitRequest, DesafioResponse
from app.auth import get_current_user, SECRET_KEY, ALGORITHM

router = APIRouter(prefix="/scan", tags=["scan"])

async def recalculate_user_score_and_level(user_id: str) -> tuple:
    # Find all scans for this user
    cursor = scans_collection.find({"user_id": user_id})
    scans = await cursor.to_list(length=1000)
    
    total_points = 0
    
    # Group scans by type
    activity_scans = []
    networking_scans = []
    bonus_scans = []
    manual_scans = []
    desafio_scans = []
    
    for scan in scans:
        stype = scan.get("type")
        if stype == "activity":
            activity_scans.append(scan)
        elif stype == "networking":
            networking_scans.append(scan)
        elif stype == "bonus":
            bonus_scans.append(scan)
        elif stype == "manual":
            manual_scans.append(scan)
        elif stype in ("desafio_final", "desafio_criativo"):
            desafio_scans.append(scan)
            
    # 1. Activities calculations
    unique_activity_ids = set()
    activities_by_day = {} # day_string -> list of activity docs
    
    # Fetch activity details to know their day and title
    activity_ids_to_fetch = []
    for scan in activity_scans:
        t_id = scan.get("target_id")
        try:
            activity_ids_to_fetch.append(ObjectId(t_id))
        except Exception:
            pass
            
    db_activities = {}
    if activity_ids_to_fetch:
        act_cursor = activities_collection.find({"_id": {"$in": activity_ids_to_fetch}})
        act_list = await act_cursor.to_list(length=100)
        db_activities = {str(act["_id"]): act for act in act_list}
        
    has_mentoria_pitch_bonus = False
    
    for scan in activity_scans:
        act_id = scan.get("target_id")
        if act_id in unique_activity_ids:
            continue
        unique_activity_ids.add(act_id)
        
        # Base activity point: 10 pts
        total_points += 10
        
        # Get activity info from DB to find the day and title
        act_info = db_activities.get(act_id)
        if act_info:
            day = act_info.get("day", "")
            if day:
                if day not in activities_by_day:
                    activities_by_day[day] = []
                activities_by_day[day].append(act_info)
            
            title = act_info.get("title", "")
            # Check for "Mentoria de Pitch" bonus (+20 pts)
            if "mentoria de pitch" in title.lower():
                has_mentoria_pitch_bonus = True
                
    # Apply daily activity count bonuses
    # - Participar de 2 atividades no mesmo dia | +10 pts
    # - Participar de 3 ou mais atividades | +20 pts (non-cumulative)
    for day, day_acts in activities_by_day.items():
        count = len(day_acts)
        if count == 2:
            total_points += 10
        elif count >= 3:
            total_points += 20
            
    # Apply Mentoria de Pitch bonus
    if has_mentoria_pitch_bonus:
        total_points += 20
        
    # 2. Networking points
    # Each networking connection awards 5 points. Max 5 connections per day can earn points.
    networking_by_day = {}
    for scan in networking_scans:
        scanned_at = scan.get("scanned_at")
        if not scanned_at:
            scanned_at = datetime.utcnow()
        day_str = scanned_at.strftime("%Y-%m-%d")
        if day_str not in networking_by_day:
            networking_by_day[day_str] = []
        networking_by_day[day_str].append(scan)
        
    for day_str, day_scans in networking_by_day.items():
        # Sort by scanned_at to reward first 5
        day_scans.sort(key=lambda s: s.get("scanned_at", datetime.min))
        rewarded_scans = day_scans[:5]
        total_points += len(rewarded_scans) * 5
        
    # 3. Bonus Codes points
    for scan in bonus_scans:
        total_points += scan.get("points_awarded", 0)
        
    # 4. Manual credit points
    for scan in manual_scans:
        total_points += scan.get("points_awarded", 0)
        
    # 5. Desafio Especial points
    for scan in desafio_scans:
        total_points += scan.get("points_awarded", 30)
        
    # Calculate level based on thresholds
    level = "Iniciante"
    if total_points >= 150:
        level = "Maker"
    elif total_points >= 100:
        level = "Conectado"
    elif total_points >= 50:
        level = "Explorador"
        
    await users_collection.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"points": total_points, "level": level}}
    )
    return total_points, level

@router.post("", response_model=ScanResponse)
async def process_scan(payload: ScanRequest, current_user: dict = Depends(get_current_user)):
    qr_data = payload.qr_data.strip()
    user_id_str = current_user["id"]
    
    # --- 1. ACTIVITY ATTENDANCE SCAN ---
    if qr_data.startswith("inova:activity:"):
        token = qr_data.replace("inova:activity:", "", 1)
        try:
            decoded = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            if decoded.get("type") != "activity_attendance":
                raise HTTPException(status_code=400, detail="Invalid token type")
            
            activity_id = decoded.get("activity_id")
        except jwt.ExpiredSignatureError:
            raise HTTPException(status_code=400, detail="This QR Code has expired! Ask the speaker to refresh it.")
        except jwt.PyJWTError:
            raise HTTPException(status_code=400, detail="Invalid QR Code token")
            
        # Verify activity exists
        activity = await activities_collection.find_one({"_id": ObjectId(activity_id)})
        if not activity:
            raise HTTPException(status_code=404, detail="Activity not found")
            
        # Check if already scanned
        existing_scan = await scans_collection.find_one({
            "user_id": user_id_str,
            "type": "activity",
            "target_id": activity_id
        })
        if existing_scan:
            raise HTTPException(
                status_code=400, 
                detail=f"You have already checked in to '{activity.get('title')}'!"
            )
            
        points = activity.get("points", 5)
        
        # Log scan
        await scans_collection.insert_one({
            "user_id": user_id_str,
            "type": "activity",
            "target_id": activity_id,
            "target_name": activity.get("title"),
            "points_awarded": points,
            "scanned_at": datetime.utcnow()
        })
        
        # Update user
        total_pts, new_lvl = await recalculate_user_score_and_level(user_id_str)
        
        return ScanResponse(
            success=True,
            message=f"Checked in! +{points} pts for '{activity.get('title')}'",
            type="activity",
            points_awarded=points,
            current_points=total_pts,
            level=new_lvl
        )
        
    # --- 2. NETWORKING QR CODE (USER TO USER) ---
    elif qr_data.startswith("inova:user:"):
        target_user_id = qr_data.replace("inova:user:", "", 1)
        if target_user_id == user_id_str:
            raise HTTPException(status_code=400, detail="You cannot scan your own QR Code!")
            
        try:
            target_user = await users_collection.find_one({"_id": ObjectId(target_user_id)})
            if not target_user:
                raise HTTPException(status_code=404, detail="Participant not found")
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid QR Code format")
            
        # Check if they have already connected
        existing_connection = await scans_collection.find_one({
            "user_id": user_id_str,
            "type": "networking",
            "target_id": target_user_id
        })
        if existing_connection:
            raise HTTPException(
                status_code=400, 
                detail=f"You are already connected with {target_user.get('name')}!"
            )
            
        # Daily limit logic: Max 5 connections per day earn points
        today_start = datetime.combine(datetime.utcnow().date(), time.min)
        today_end = datetime.combine(datetime.utcnow().date(), time.max)
        
        daily_scans_count = await scans_collection.count_documents({
            "user_id": user_id_str,
            "type": "networking",
            "scanned_at": {"$gte": today_start, "$lte": today_end}
        })
        
        points_awarded = 5 if daily_scans_count < 5 else 0
        message = f"Connected with {target_user.get('name')}!"
        if points_awarded > 0:
            message += f" +{points_awarded} pts"
        else:
            message += " (Daily connection points limit of 5 reached!)"
            
        # Save bidirectional connection scans to reward both users and trace connection
        # Scanned user points calculation:
        target_daily_scans_count = await scans_collection.count_documents({
            "user_id": target_user_id,
            "type": "networking",
            "scanned_at": {"$gte": today_start, "$lte": today_end}
        })
        target_points_awarded = 5 if target_daily_scans_count < 5 else 0
        
        # Insert scan for user scanning
        await scans_collection.insert_one({
            "user_id": user_id_str,
            "type": "networking",
            "target_id": target_user_id,
            "target_name": target_user.get("name"),
            "points_awarded": points_awarded,
            "scanned_at": datetime.utcnow()
        })
        
        # Insert scan for the scanned user
        await scans_collection.insert_one({
            "user_id": target_user_id,
            "type": "networking",
            "target_id": user_id_str,
            "target_name": current_user.get("name"),
            "points_awarded": target_points_awarded,
            "scanned_at": datetime.utcnow()
        })
        
        # Recalculate for both
        total_pts, new_lvl = await recalculate_user_score_and_level(user_id_str)
        await recalculate_user_score_and_level(target_user_id)
        
        return ScanResponse(
            success=True,
            message=message,
            type="networking",
            points_awarded=points_awarded,
            current_points=total_pts,
            level=new_lvl
        )
        
    # --- 3. BONUS CODE (QR SCAN RESCUE) ---
    elif qr_data.startswith("inova:bonus:"):
        bonus_code = qr_data.replace("inova:bonus:", "", 1)
        return await claim_bonus_code_logic(bonus_code, user_id_str)
        
    else:
        raise HTTPException(
            status_code=400, 
            detail="Unknown QR Code layout. Please make sure you are scanning a valid Passaporte Inovação QR Code."
        )

@router.post("/claim-code", response_model=ScanResponse)
async def claim_bonus_code_api(payload: BonusCodeClaimRequest, current_user: dict = Depends(get_current_user)):
    return await claim_bonus_code_logic(payload.code, current_user["id"])

async def claim_bonus_code_logic(code: str, user_id_str: str) -> ScanResponse:
    code_upper = code.strip().upper()
    
    bonus = await bonus_codes_collection.find_one({"code": code_upper})
    if not bonus:
        raise HTTPException(status_code=404, detail="Bonus code not found")
        
    # Check expiration
    if bonus.get("expires_at") and datetime.utcnow() > bonus["expires_at"]:
        raise HTTPException(status_code=400, detail="This bonus code has expired")
        
    # Check max uses
    if bonus.get("max_uses") and bonus.get("current_uses", 0) >= bonus["max_uses"]:
        raise HTTPException(status_code=400, detail="This bonus code has reached its maximum usage limit")
        
    # Check if already claimed by this user
    already_claimed = await scans_collection.find_one({
        "user_id": user_id_str,
        "type": "bonus",
        "target_id": code_upper
    })
    if already_claimed:
        raise HTTPException(status_code=400, detail="You have already claimed this bonus code!")
        
    points = bonus.get("points", 10)
    
    # Increment usage counter
    await bonus_codes_collection.update_one(
        {"code": code_upper},
        {"$inc": {"current_uses": 1}}
    )
    
    # Record scan
    await scans_collection.insert_one({
        "user_id": user_id_str,
        "type": "bonus",
        "target_id": code_upper,
        "target_name": f"Bonus Code: {code_upper}",
        "points_awarded": points,
        "scanned_at": datetime.utcnow()
    })
    
    # Recalculate
    total_pts, new_lvl = await recalculate_user_score_and_level(user_id_str)
    
    return ScanResponse(
        success=True,
        message=f"Bonus claimed successfully! +{points} pts",
        type="bonus",
        points_awarded=points,
        current_points=total_pts,
        level=new_lvl
    )

@router.post("/desafio", response_model=DesafioResponse)
async def submit_desafio(payload: DesafioSubmitRequest, current_user: dict = Depends(get_current_user)):
    user_id_str = current_user["id"]
    
    # Check if user already submitted the desafio
    existing = await desafios_collection.find_one({"user_id": user_id_str})
    if existing:
        raise HTTPException(status_code=400, detail="Você já enviou sua resposta para o Desafio Especial!")
        
    answer = payload.answer.strip()
    if not answer:
        raise HTTPException(status_code=400, detail="A resposta do desafio não pode estar vazia.")
        
    new_desafio = {
        "user_id": user_id_str,
        "user_name": current_user["name"],
        "user_email": current_user["email"],
        "answer": answer,
        "submitted_at": datetime.utcnow(),
        "extra_points_awarded": False,
        "extra_points_awarded_at": None,
        "extra_points_awarded_by": None
    }
    
    result = await desafios_collection.insert_one(new_desafio)
    new_desafio["_id"] = result.inserted_id
    
    # Save a scan record for completing the final challenge
    await scans_collection.insert_one({
        "user_id": user_id_str,
        "type": "desafio_final",
        "target_id": "desafio_final",
        "target_name": "Desafio Especial: Resposta Enviada",
        "points_awarded": 30,
        "scanned_at": datetime.utcnow()
    })
    
    # Recalculate score and level
    await recalculate_user_score_and_level(user_id_str)
    
    return serialize_doc(new_desafio)

from typing import Optional

@router.get("/desafio", response_model=Optional[DesafioResponse])
async def get_my_desafio(current_user: dict = Depends(get_current_user)):
    user_id_str = current_user["id"]
    desafio = await desafios_collection.find_one({"user_id": user_id_str})
    if not desafio:
        return None
    return serialize_doc(desafio)

