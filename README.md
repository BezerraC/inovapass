# INOVA EXPOFEIRA AMAPÁ 2026 - Passaporte da Inovação

Este é o sistema de gamificação e gerenciamento de jornada para o evento **INOVA EXPOFEIRA AMAPÁ 2026** (uma experiência do Hub de Inovação Amazoom, em parceria com Casa Azul, Unifap Digital e IFAP).

O projeto é estruturado em formato **Monorepo**:
- **`backend/`**: API desenvolvida em Python FastAPI integrada com banco de dados MongoDB (compatível com MongoDB Atlas).
- **`frontend/`**: Aplicação Next.js (App Router), projetada com design dark premium, focada na experiência mobile e com suporte para projeção do Leaderboard em tempo real.

---

## 🛠️ Requisitos de Instalação e Execução

### 1. Configurando o Backend (FastAPI)

1. Entre na pasta `backend/`:
   ```bash
   cd backend
   ```

2. Crie e ative um ambiente virtual Python:
   **No Windows (PowerShell):**
   ```powershell
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   ```
   **No Linux/macOS:**
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```

3. Instale as dependências:
   ```bash
   pip install -r requirements.txt
   ```

4. Configure as variáveis de ambiente no arquivo `.env` (já criado em `backend/.env`):
   ```env
   DATABASE_URL=mongodb://localhost:27017 # Altere para sua String de Conexão do MongoDB Atlas se preferir
   DB_NAME=inovapass
   JWT_SECRET=supersecretkeyforinovaexpofeira2026
   ```

5. Execute o servidor de desenvolvimento:
   ```bash
   uvicorn app.main:app --reload
   ```
   *O backend estará rodando em `http://localhost:8000`. Acesse a documentação interativa das rotas (Swagger) em `http://localhost:8000/docs`.*

6. Para rodar a suíte de testes de integração:
   ```bash
   pytest
   ```

---

### 2. Configurando o Frontend (Next.js)

1. Abra um terminal separado e acesse a pasta `frontend/`:
   ```bash
   cd frontend
   ```

2. Instale as dependências (já inclui `html5-qrcode` para leitura de câmera e `qrcode` para geração):
   ```bash
   npm install
   ```

3. Execute o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
   *O frontend estará rodando em `http://localhost:3000`.*

---

## 🎮 Regras da Gamificação (Passaporte da Inovação)

### Pontuação por Atividade:
- **Participação em Oficina**: 10 pontos.
- **Participação em Talk**: 5 pontos.
- **Participação na Oficina de Pitch (Dia 12/08)**: 30 pontos.
- **Perguntas ao Palestrante (Staff)**: 5 pontos (atribuídos manualmente).
- **Networking (QR Code entre participantes)**: 10 pontos para cada (sincronização bidirecional, com limite máximo de 5 conexões pontuadas por dia para evitar exploração de pontos).
- **Código Bônus (Kahoot/Quizzes)**: Pontuação configurável resgatada digitando uma palavra-chave (ex: `INOVA30`).

### Níveis / Marcos de Prêmios (Milestones):
- **Iniciante** (`< 50 pts`): Nível inicial.
- **Nível Explorador** (`>= 50 pts`): Ganha Adesivo do Hub Amazoom.
- **Nível Conectado** (`>= 100 pts`): Ganha Voucher para Café/Lanche na Expofeira.
- **Nível Maker** (`>= 150 pts`): Ganha Camiseta ou Brinde 3D.
- **Top 10**: Candidato à classificação para o Pitch Day no dia 14 de agosto, concorrendo aos prêmios de R$ 5.000, R$ 3.000 e R$ 2.000.

---

## 🔑 Credenciais para Testes Rápidos

Ao iniciar o backend pela primeira vez, ele automaticamente criará o banco de dados e as coleções e semeará as atividades da programação oficial.

Além disso, o seguinte usuário administrador padrão é criado:
- **E-mail**: `admin@inova.com`
- **Senha**: `admininova2026`

*Nota: Você também pode usar a tela de cadastro inicial no frontend para criar contas com papel `admin` ou `staff` de forma imediata para facilitar os testes das telas.*
