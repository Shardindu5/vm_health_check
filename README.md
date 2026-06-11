# VM Health Check MVP

## What this MVP does
- Lists configured VMs
- Checks each VM power state
- Shows overall health
- Shows service status for running VMs
- Supports manual re-check

## Current implementation
- Backend: FastAPI
- Frontend: React + Vite
- Azure integration: real SDK hook included, mock mode enabled by default
- Service checks: mock implementation with extension point for a real guest checker

## Quick start

### Terminal 1 — backend
cd backend
python -m venv .venv

#### Windows
.venv\Scripts\activate

#### Linux/macOS
source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000

### Terminal 2 — frontend
cd frontend
npm install
npm run dev

## URLs
- API root: http://localhost:8000/
- Swagger: http://localhost:8000/docs
- UI: http://localhost:5173
