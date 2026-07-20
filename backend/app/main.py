from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime, timedelta
import asyncio

from app.database import (
    users_collection, 
    activities_collection, 
    bonus_codes_collection, 
    check_db_connection
)
from app.auth import get_password_hash
from app.routes import auth, activities, scans, leaderboard, admin

app = FastAPI(
    title="Inova Expofeira Gamification API",
    description="Backend API for the INOVA EXPOFEIRA AMAPÁ 2026 Gamification System",
    version="1.0.0"
)

# Enable CORS for the Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify ["http://localhost:3000"]
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Connect Router modules
app.include_router(auth.router, prefix="/api")
app.include_router(activities.router, prefix="/api")
app.include_router(scans.router, prefix="/api")
app.include_router(leaderboard.router, prefix="/api")
app.include_router(admin.router, prefix="/api")

@app.get("/")
async def root():
    return {
        "status": "online",
        "project": "INOVA EXPOFEIRA AMAPÁ 2026 Gamification System",
        "version": "1.0.0"
    }

@app.get("/api/health")
async def health_check():
    db_connected = await check_db_connection()
    return {
        "status": "healthy" if db_connected else "unhealthy",
        "database_connected": db_connected,
        "timestamp": datetime.utcnow().isoformat()
    }

async def seed_data():
    # 1. Create Indexes
    await users_collection.create_index("email", unique=True)
    await bonus_codes_collection.create_index("code", unique=True)
    
    # 2. Seed Admin User if not exists
    admin_email = "admin@inova.com"
    admin_exists = await users_collection.find_one({"email": admin_email})
    if not admin_exists:
        hashed_password = get_password_hash("admininova2026")
        admin_user = {
            "name": "Coordenação Inova",
            "email": admin_email,
            "password_hash": hashed_password,
            "role": "admin",
            "points": 0,
            "level": "Admin",
            "redeemed_milestones": [],
            "created_at": datetime.utcnow()
        }
        await users_collection.insert_one(admin_user)
        print("Seeded default admin user: admin@inova.com / admininova2026")

    # 3. Seed Activities if empty
    act_count = await activities_collection.count_documents({})
    if act_count == 0:
        default_activities = [
            # --- DIA 10/08 ---
            {
                "title": "Talk: Bioeconomia e Oportunidades na Amazônia",
                "type": "talk",
                "points": 5,
                "room": "Sala 1 (Sala Multiuso)",
                "schedule": "08h30–10h30",
                "day": "10/08",
                "presenter": "Prof. Diego Armando",
                "vagas": 30
            },
            {
                "title": "Oficina de Letramento Digital",
                "type": "oficina",
                "points": 10,
                "room": "Sala 2 (Auditório)",
                "schedule": "08h30–10h30",
                "day": "10/08",
                "presenter": "Unifap Digital",
                "vagas": 15
            },
            {
                "title": "Oficina de IA para Negócios",
                "type": "oficina",
                "points": 10,
                "room": "Sala 1 (Sala Multiuso)",
                "schedule": "10h30–12h",
                "day": "10/08",
                "presenter": "Luciano Bruno (ToT Lab IA)",
                "vagas": 30
            },
            {
                "title": "Workshop: Prestação de Contas",
                "type": "workshop",
                "points": 10,
                "room": "Sala 2 (Auditório)",
                "schedule": "10h30–12h",
                "day": "10/08",
                "presenter": "Gilberto Almeida (JudBR)",
                "vagas": 30
            },
            {
                "title": "Workshop: Elaboração de Projetos",
                "type": "workshop",
                "points": 10,
                "room": "Sala 1 (Sala Multiuso)",
                "schedule": "14h–18h",
                "day": "10/08",
                "presenter": "Hub Amazoom / Parcerias",
                "vagas": 20
            },
            {
                "title": "Oficina Maker: Impressão 3D",
                "type": "oficina",
                "points": 10,
                "room": "Sala 2 (Auditório)",
                "schedule": "14h–18h",
                "day": "10/08",
                "presenter": "Equipe IFAP",
                "vagas": 25
            },
            # --- DIA 11/08 ---
            {
                "title": "Talk: Educação Financeira",
                "type": "talk",
                "points": 5,
                "room": "Sala 1 (Sala Multiuso)",
                "schedule": "08h30–10h30",
                "day": "11/08",
                "presenter": "Edgar Torres (Norte Seguros)",
                "vagas": 40
            },
            {
                "title": "Mentoria NextBio Amazônia (Swissnex)",
                "type": "mentoria",
                "points": 10,
                "room": "Sala 1 (Sala Multiuso)",
                "schedule": "14h–18h",
                "day": "11/08",
                "presenter": "Erika Bezerra (IFAP)",
                "vagas": 30
            },
            # --- DIA 12/08 ---
            {
                "title": "Oficina de Elaboração de Pitch",
                "type": "oficina",
                "points": 30,
                "room": "Sala 2 (Auditório)",
                "schedule": "14h–18h",
                "day": "12/08",
                "presenter": "Banca / Mentores",
                "vagas": 30
            },
            # --- DIA 14/08 (PITCH DAY) ---
            {
                "title": "Pitch Day & Encerramento (Demo Day)",
                "type": "pitch",
                "points": 5,
                "room": "Auditório Hub de Inovação Amazoom",
                "schedule": "09h–12h",
                "day": "14/08",
                "presenter": "Banca Avaliadora",
                "vagas": 100
            }
        ]
        await activities_collection.insert_many(default_activities)
        print("Seeded default activities schedule.")

    # 4. Seed Default Bonus Codes if empty
    bonus_count = await bonus_codes_collection.count_documents({})
    if bonus_count == 0:
        default_bonuses = [
            {
                "code": "INOVA30",
                "points": 30,
                "max_uses": 50,
                "current_uses": 0,
                "expires_at": datetime.utcnow() + timedelta(days=30),
                "created_at": datetime.utcnow()
            },
            {
                "code": "AMAZOOM10",
                "points": 10,
                "max_uses": 200,
                "current_uses": 0,
                "expires_at": datetime.utcnow() + timedelta(days=30),
                "created_at": datetime.utcnow()
            },
            {
                "code": "MARKER20",
                "points": 20,
                "max_uses": 100,
                "current_uses": 0,
                "expires_at": datetime.utcnow() + timedelta(days=30),
                "created_at": datetime.utcnow()
            }
        ]
        await bonus_codes_collection.insert_many(default_bonuses)
        print("Seeded default bonus codes.")

@app.on_event("startup")
async def startup_event():
    # Attempt to seed data
    try:
        await seed_data()
    except Exception as e:
        print(f"Startup seeding failed: {e}")
