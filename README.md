# Climate Risk and Crop Insurance App

This project recreates your crop insurance interface using:

- `frontend/`: Next.js + TypeScript UI
- `backend/`: FastAPI service for dashboard and simulation data

## 1) Run the FastAPI backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

API docs will be available at `http://127.0.0.1:8000/docs`.

## 2) Run the TypeScript frontend

```bash
cd frontend
copy .env.local.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`.

## Available API endpoints

- `GET /health`
- `GET /api/overview`
- `GET /api/glm`
- `GET /api/insurance-zones`
- `POST /api/simulate`

## Notes

- The simulator currently uses deterministic modelling logic in `backend/main.py`.
- You can replace static values with database-backed values later without changing the frontend contracts.
