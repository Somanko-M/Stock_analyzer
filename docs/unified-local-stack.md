# Unified local stack

There is one application backend: `backend/`. The former root `server/`
service was removed because it duplicated API routes and used a separate SQLite
store. The application topology is now:

```text
Vite frontend (5173) → Express + Prisma API (4000) → PostgreSQL (5432)
                                               └──→ Python ML service (8001)
```

## One-time setup

1. Install PostgreSQL 16 and create a `stock_analyzer` database.
2. Copy `backend/.env.example` to `backend/.env` and set a valid
   `DATABASE_URL`, e.g.:

   ```text
   DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@127.0.0.1:5432/stock_analyzer?schema=public
   ```

3. Install frontend and backend dependencies:

   ```powershell
   npm install
   cd backend
   npm install
   npm run db:deploy
   npm run db:seed
   ```

4. Install the ML service dependencies:

   ```powershell
   cd ..\ml-service
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   python -m pip install -r requirements.txt
   ```

## Run

Use three terminals:

```powershell
# terminal 1
cd ml-service
.\.venv\Scripts\Activate.ps1
uvicorn app:app --host 127.0.0.1 --port 8001

# terminal 2
cd backend
npm run dev

# terminal 3, repository root
npm run dev
```

The frontend uses Vite's `/api` proxy to reach port 4000. It never contacts
PostgreSQL or the ML service directly.

`UPSTOX_ACCESS_TOKEN` is optional for local development. When it is absent,
the backend serves clearly labelled synthetic demo history so the chart and ML
flow remain testable. Add a valid token before using market-provider data.
