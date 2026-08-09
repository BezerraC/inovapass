from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime

# Helper to convert MongoDB object IDs
def serialize_doc(doc) -> dict:
    if not doc:
        return {}
    serialized = {**doc}
    if "_id" in serialized:
        serialized["id"] = str(serialized["_id"])
        del serialized["_id"]
    return serialized

def serialize_list(docs) -> list:
    return [serialize_doc(doc) for doc in docs]

# User Models
class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6)
    role: Optional[str] = "participant"  # participant, staff, admin

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    name: str
    email: EmailStr
    role: str
    points: int = 0
    level: str = "Nenhum"
    created_at: datetime

# Activity Models
class ActivityCreate(BaseModel):
    title: str
    type: str  # oficina, talk, workshop, maker, pitch, mentoria
    points: int
    room: str  # Sala 1, Sala 2, Auditório
    schedule: str  # e.g., "08h30-10h30"
    day: str  # e.g., "10/08", "11/08", "12/08", "14/08"
    presenter: Optional[str] = ""
    vagas: Optional[int] = None

class ActivityResponse(BaseModel):
    id: str
    title: str
    type: str
    points: int
    room: str
    schedule: str
    day: str
    presenter: str
    vagas: Optional[int] = None
    checked_in: Optional[bool] = False

# Scan Models
class ScanRequest(BaseModel):
    qr_data: str  # Content from QR Code scanner

class ScanResponse(BaseModel):
    success: bool
    message: str
    type: str  # activity, networking, bonus
    points_awarded: int
    current_points: int
    level: str

class BonusCodeClaimRequest(BaseModel):
    code: str

# Admin Models
class ManualCreditRequest(BaseModel):
    email: EmailStr
    points: int
    reason: str

class MilestoneRedeemRequest(BaseModel):
    email: EmailStr
    points_required: int

class UserAdminResponse(BaseModel):
    id: str
    name: str
    email: EmailStr
    role: str
    points: int
    level: str
    redeemed_milestones: List[int] = []  # list of points required for redeemed milestones, e.g. [50, 100]

# Desafio Models
class DesafioSubmitRequest(BaseModel):
    answer: str

class DesafioResponse(BaseModel):
    id: str
    user_id: str
    user_name: str
    user_email: str
    answer: str
    submitted_at: datetime
    extra_points_awarded: bool
    extra_points_awarded_at: Optional[datetime] = None

