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
                "title": "Como Transformar uma Ideia em Solução de Impacto",
                "type": "oficina",
                "points": 10,
                "room": "Sala Multiuso",
                "schedule": "9h–11h",
                "day": "10/08",
                "presenter": "Erika Bezerra (IFAP)",
                "vagas": 20
            },
            {
                "title": "Ideação na Prática: Métodos para Criar Negócios Inovadores",
                "type": "oficina",
                "points": 10,
                "room": "Sala Multiuso",
                "schedule": "14h–17h",
                "day": "10/08",
                "presenter": "Uéric Ferreira (Sebrae)",
                "vagas": 30
            },
            {
                "title": "Prestação de Contas com o FomentoBR: Do Edital à prestação de contas, sem complicação",
                "type": "workshop",
                "points": 10,
                "room": "Auditório",
                "schedule": "9h–11h",
                "day": "10/08",
                "presenter": "Gilberto Almeida (JudBR)",
                "vagas": None
            },
            {
                "title": "Claude IA para Desenvolvedores: Automatize, Programe e Produza Mais com Inteligência Artificial",
                "type": "talk",
                "points": 10,
                "room": "Auditório",
                "schedule": "14h–17h",
                "day": "10/08",
                "presenter": "Adailton Lima (Medbolso)",
                "vagas": None
            },
            # --- DIA 11/08 ---
            {
                "title": "Estratégias para Captar Recursos para seu Projeto",
                "type": "talk",
                "points": 10,
                "room": "Sala Multiuso",
                "schedule": "9h–10h",
                "day": "11/08",
                "presenter": "Gabrielly Cordeiro (Unifap Digital)",
                "vagas": None
            },
            {
                "title": "IA na Prática: Ferramentas que Aumentam sua Produtividade",
                "type": "oficina",
                "points": 10,
                "room": "Sala Multiuso",
                "schedule": "10h–12h",
                "day": "11/08",
                "presenter": "Luciano Bruno (ToT Lab)",
                "vagas": None
            },
            {
                "title": "Mentoria NexBio Amazônia (exclusivo para participantes do programa NexBio da Swissnex)",
                "type": "mentoria",
                "points": 10,
                "room": "Sala Multiuso",
                "schedule": "14h–16h",
                "day": "11/08",
                "presenter": "Erika Bezerra, Victor Hugo e Osvaldo Vasconcelos (IFAP)",
                "vagas": None
            },
            {
                "title": "Inteligência Financeira: O motor para transformar ideias em oportunidades",
                "type": "talk",
                "points": 10,
                "room": "Sala Multiuso",
                "schedule": "16h–17h",
                "day": "11/08",
                "presenter": "Edgar Torres (Norte Seguro)",
                "vagas": None
            },
            {
                "title": "Encontro com Startups: Captação de Recursos de PD&I (exclusivo para startups com CNPJ e TRL 3 ou superior)",
                "type": "workshop",
                "points": 10,
                "room": "Sala 01",
                "schedule": "15h–17h",
                "day": "11/08",
                "presenter": "Vladmir Quéops (Instituto Epoqui da Amazônia)",
                "vagas": None
            },
            {
                "title": "Como Criar uma Startup do Zero: Da Oportunidade ao Modelo de Negócio",
                "type": "oficina",
                "points": 10,
                "room": "Auditório",
                "schedule": "9h–10h30",
                "day": "11/08",
                "presenter": "Eric Wigman (Unifap Digital)",
                "vagas": 15
            },
            {
                "title": "Gestão de Projetos Ágeis: Planeje, Execute e Entregue Resultados",
                "type": "oficina",
                "points": 10,
                "room": "Auditório",
                "schedule": "14h–17h",
                "day": "11/08",
                "presenter": "Rilton Nóbrega (Unifap Digital)",
                "vagas": 15
            },
            # --- DIA 12/08 ---
            {
                "title": "Mentoria de Pitch: Apresente sua Ideia com Clareza e Confiança",
                "type": "mentoria",
                "points": 10,
                "room": "Trilha: Pitch",
                "schedule": "9h–11h",
                "day": "12/08",
                "presenter": "Emanuelle Tavares (A Amazona); Isaac Vale (Ekko Shappe); João da Silva (Sumano); Bruno Cavalcante (IFAP)",
                "vagas": None
            },
            {
                "title": "Pitch Day de Ideias (requisito: participação no mínimo em uma programação do Inova Expofeira, não possuir CNPJ)",
                "type": "pitch",
                "points": 10,
                "room": "Trilha: Pitch",
                "schedule": "14h–17h",
                "day": "12/08",
                "presenter": "Banca Avaliadora",
                "vagas": None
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
