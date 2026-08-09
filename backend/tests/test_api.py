import os
import pytest
import asyncio
from httpx import AsyncClient, ASGITransport
from motor.motor_asyncio import AsyncIOMotorClient

# Set test database before imports
os.environ["DB_NAME"] = "inovapass_test"
os.environ["JWT_SECRET"] = "testsecretkeyforinovaexpofeira2026"

from app.main import app
import app.database as db_mod

@pytest.fixture
def anyio_backend():
    return "asyncio"

def rebind_db_collections():
    import app.main
    import app.auth as auth_helper
    import app.routes.auth as auth_route
    import app.routes.activities as act_route
    import app.routes.scans as scan_route
    import app.routes.leaderboard as lead_route
    import app.routes.admin as admin_route

    client = AsyncIOMotorClient(db_mod.MONGODB_URL)
    db = client[db_mod.DB_NAME]
    
    db_mod.client = client
    db_mod.db = db
    
    collections = {
        "users_collection": db["users"],
        "activities_collection": db["activities"],
        "scans_collection": db["scans"],
        "bonus_codes_collection": db["bonus_codes"],
        "milestones_collection": db["milestones"]
    }
    
    modules = [db_mod, app.main, auth_helper, auth_route, act_route, scan_route, lead_route, admin_route]
    for mod in modules:
        for name, col in collections.items():
            if hasattr(mod, name):
                setattr(mod, name, col)

@pytest.fixture(autouse=True)
async def clean_db(anyio_backend):
    # Re-initialize the motor client and rebind all collections for the current running event loop
    rebind_db_collections()
    
    try:
        # Check connection and clean test collections before each test
        await asyncio.wait_for(db_mod.users_collection.delete_many({}), timeout=5.0)
        await db_mod.activities_collection.delete_many({})
        await db_mod.scans_collection.delete_many({})
        await db_mod.bonus_codes_collection.delete_many({})
    except Exception as e:
        pytest.skip(f"MongoDB connection timed out or failed: {e}. Skipping tests.")
        return
    
    # Re-seed test database
    from app.main import seed_data
    await seed_data()
    yield

@pytest.mark.anyio
async def test_auth_flow():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # 1. Register a participant
        reg_resp = await ac.post("/api/auth/register", json={
            "name": "João Silva",
            "email": "joao@example.com",
            "password": "mysecretpassword",
            "role": "participant"
        })
        assert reg_resp.status_code == 201
        data = reg_resp.json()
        assert "access_token" in data
        assert data["user"]["name"] == "João Silva"
        assert data["user"]["points"] == 0
        assert data["user"]["level"] == "Nenhum"

        # 2. Duplicate registration should fail
        dup_resp = await ac.post("/api/auth/register", json={
            "name": "João Duplicate",
            "email": "joao@example.com",
            "password": "anotherpassword"
        })
        assert dup_resp.status_code == 400

        # 3. Login
        login_resp = await ac.post("/api/auth/login", json={
            "email": "joao@example.com",
            "password": "mysecretpassword"
        })
        assert login_resp.status_code == 200
        assert "access_token" in login_resp.json()

        # 4. Profile endpoint with token
        token = login_resp.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        me_resp = await ac.get("/api/auth/me", headers=headers)
        assert me_resp.status_code == 200
        assert me_resp.json()["email"] == "joao@example.com"

@pytest.mark.anyio
async def test_activities_and_scan():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # 1. Register João (Participant) and Admin login
        reg_resp = await ac.post("/api/auth/register", json={
            "name": "João",
            "email": "joao@example.com",
            "password": "password"
        })
        joao_token = reg_resp.json()["access_token"]
        joao_headers = {"Authorization": f"Bearer {joao_token}"}
        
        admin_login = await ac.post("/api/auth/login", json={
            "email": "admin@inova.com",
            "password": "admininova2026"
        })
        admin_token = admin_login.json()["access_token"]
        admin_headers = {"Authorization": f"Bearer {admin_token}"}
        
        # 2. Get activities list
        act_resp = await ac.get("/api/activities", headers=joao_headers)
        assert act_resp.status_code == 200
        activities = act_resp.json()
        assert len(activities) > 0
        activity_id = activities[0]["id"]
        
        # 3. Generate QR code (token) as Admin
        qr_resp = await ac.get(f"/api/activities/{activity_id}/qrcode", headers=admin_headers)
        assert qr_resp.status_code == 200
        qr_data = qr_resp.json()["qr_data"]
        assert qr_data.startswith("inova:activity:")
        
        # 4. Scan as João
        scan_resp = await ac.post("/api/scan", json={"qr_data": qr_data}, headers=joao_headers)
        assert scan_resp.status_code == 200
        scan_data = scan_resp.json()
        assert scan_data["success"] is True
        assert scan_data["points_awarded"] > 0
        
        # 5. Duplicate Scan should fail
        dup_scan = await ac.post("/api/scan", json={"qr_data": qr_data}, headers=joao_headers)
        assert dup_scan.status_code == 400
        assert "already checked in" in dup_scan.json()["detail"]

@pytest.mark.anyio
async def test_networking_scans():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # Register User A
        a_resp = await ac.post("/api/auth/register", json={
            "name": "User A",
            "email": "usera@example.com",
            "password": "password"
        })
        a_token = a_resp.json()["access_token"]
        a_id = a_resp.json()["user"]["id"]
        a_headers = {"Authorization": f"Bearer {a_token}"}

        # Register User B
        b_resp = await ac.post("/api/auth/register", json={
            "name": "User B",
            "email": "userb@example.com",
            "password": "password"
        })
        b_token = b_resp.json()["access_token"]
        b_id = b_resp.json()["user"]["id"]
        b_headers = {"Authorization": f"Bearer {b_token}"}
        
        # User A scans User B
        scan_resp = await ac.post("/api/scan", json={"qr_data": f"inova:user:{b_id}"}, headers=a_headers)
        assert scan_resp.status_code == 200
        data = scan_resp.json()
        assert data["success"] is True
        assert data["points_awarded"] == 5
        assert data["current_points"] == 5

        # Symmetrical points verify: User B should now have 5 points too
        me_b = await ac.get("/api/auth/me", headers=b_headers)
        assert me_b.json()["points"] == 5

        # Duplicate networking scan should fail
        dup_resp = await ac.post("/api/scan", json={"qr_data": f"inova:user:{b_id}"}, headers=a_headers)
        assert dup_resp.status_code == 400

@pytest.mark.anyio
async def test_bonus_code_claim():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        reg_resp = await ac.post("/api/auth/register", json={
            "name": "João",
            "email": "joao@example.com",
            "password": "password"
        })
        headers = {"Authorization": f"Bearer {reg_resp.json()['access_token']}"}
        
        # Claim INOVA30 code
        claim_resp = await ac.post("/api/scan/claim-code", json={"code": "INOVA30"}, headers=headers)
        assert claim_resp.status_code == 200
        assert claim_resp.json()["points_awarded"] == 30
        assert claim_resp.json()["current_points"] == 30
        
        # Claim duplicate should fail
        dup_resp = await ac.post("/api/scan/claim-code", json={"code": "INOVA30"}, headers=headers)
        assert dup_resp.status_code == 400

@pytest.mark.anyio
async def test_admin_manual_credit():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # Register user
        reg_resp = await ac.post("/api/auth/register", json={
            "name": "João",
            "email": "joao@example.com",
            "password": "password"
        })
        
        # Admin login
        admin_login = await ac.post("/api/auth/login", json={
            "email": "admin@inova.com",
            "password": "admininova2026"
        })
        admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}
        
        # Credit points
        credit_resp = await ac.post("/api/admin/credit-points", json={
            "email": "joao@example.com",
            "points": 15,
            "reason": "Excelente pergunta sobre Bioeconomia"
        }, headers=admin_headers)
        assert credit_resp.status_code == 200
        assert credit_resp.json()["current_points"] == 15

@pytest.mark.anyio
async def test_desafio_especial():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # Register participant
        reg_resp = await ac.post("/api/auth/register", json={
            "name": "Pedro",
            "email": "pedro@example.com",
            "password": "password"
        })
        pedro_headers = {"Authorization": f"Bearer {reg_resp.json()['access_token']}"}
        
        # Admin login
        admin_login = await ac.post("/api/auth/login", json={
            "email": "admin@inova.com",
            "password": "admininova2026"
        })
        admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}
        
        # Submit challenge response
        submit_resp = await ac.post("/api/scan/desafio", json={"answer": "Minha ideia inovadora para a Expofeira"}, headers=pedro_headers)
        assert submit_resp.status_code == 200
        data = submit_resp.json()
        assert data["answer"] == "Minha ideia inovadora para a Expofeira"
        assert data["extra_points_awarded"] is False
        
        # Verify points: Pedro should now have 30 points
        me_resp = await ac.get("/api/auth/me", headers=pedro_headers)
        assert me_resp.json()["points"] == 30
        
        # Duplicate submit should fail
        dup_resp = await ac.post("/api/scan/desafio", json={"answer": "Outra ideia"}, headers=pedro_headers)
        assert dup_resp.status_code == 400
        
        # List challenges as Admin
        list_resp = await ac.get("/api/admin/desafios", headers=admin_headers)
        assert list_resp.status_code == 200
        desafios = list_resp.json()
        assert len(desafios) > 0
        desafio_id = desafios[0]["id"]
        
        # Award creative bonus (+30 pts)
        bonus_resp = await ac.post(f"/api/admin/desafios/{desafio_id}/creative-bonus", headers=admin_headers)
        assert bonus_resp.status_code == 200
        assert bonus_resp.json()["current_points"] == 60
        
        # Verify Pedro profile points
        me_resp = await ac.get("/api/auth/me", headers=pedro_headers)
        assert me_resp.json()["points"] == 60
