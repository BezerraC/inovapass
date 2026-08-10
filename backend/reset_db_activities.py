import asyncio
from app.database import activities_collection
from app.main import seed_data

async def main():
    print("Deletando atividades antigas do banco...")
    await activities_collection.delete_many({})
    print("Recriando atividades com as novas regras...")
    await seed_data()
    print("Pronto! Atividades reiniciadas com sucesso no banco de dados.")

if __name__ == "__main__":
    asyncio.run(main())
