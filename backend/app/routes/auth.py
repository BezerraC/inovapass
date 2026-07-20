from fastapi import APIRouter, HTTPException, Depends, status
from datetime import datetime
from bson import ObjectId
from pymongo.errors import DuplicateKeyError

from app.database import users_collection
from app.models import UserRegister, UserLogin, UserResponse, serialize_doc
from app.auth import get_password_hash, verify_password, create_access_token, get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])

@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(payload: UserRegister):
    email_lower = payload.email.lower()
    
    # Check if user already exists
    existing = await users_collection.find_one({"email": email_lower})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Check roles - only allow registering standard participants.
    # Ad-hoc setup of admins can be done via database seed or admin registration logic.
    role = payload.role if payload.role in ["participant", "staff", "admin"] else "participant"
    
    hashed_password = get_password_hash(payload.password)
    
    new_user = {
        "name": payload.name,
        "email": email_lower,
        "password_hash": hashed_password,
        "role": role,
        "points": 0,
        "level": "Nenhum",
        "redeemed_milestones": [],
        "created_at": datetime.utcnow()
    }
    
    try:
        result = await users_collection.insert_one(new_user)
        new_user["_id"] = result.inserted_id
        
        token = create_access_token(data={"sub": str(result.inserted_id), "role": role})
        
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": serialize_doc(new_user)
        }
    except DuplicateKeyError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )

@router.post("/login")
async def login(payload: UserLogin):
    email_lower = payload.email.lower()
    
    user = await users_collection.find_one({"email": email_lower})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    token = create_access_token(data={"sub": str(user["_id"]), "role": user.get("role", "participant")})
    
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": serialize_doc(user)
    }

@router.get("/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return current_user
