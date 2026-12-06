# Hyundai Automotive AI Assistant

A full-stack, evidence-grounded Hyundai brochure assistant with authentication, PDF ingestion, page-level citations, grounded chat, vehicle comparison, and transparent recommendations.

## Architecture

- React 18 + TypeScript + Vite frontend
- FastAPI + SQLAlchemy backend
- SQLite for local development; PostgreSQL with pgvector supported through `DATABASE_URL`
- PyMuPDF text extraction with optional Tesseract OCR fallback
- Gemini embeddings (optional) or a local lexical hash embedding fallback
- Groq/Gemini LLM providers (optional); without provider credentials, responses are extractive and brochure-grounded

## Run locally

### Backend

```bash
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
.venv/bin/uvicorn app.main:app --app-dir backend --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Environment

Copy `.env.example` and configure only the services you use:

- `JWT_SECRET`
- `DATABASE_URL`
- `GEMINI_API_KEY`
- `GEMINI_EMBEDDING_MODEL`
- `GROQ_API_KEY`
- `GROQ_MODEL`
- `CORS_ORIGINS`

## Tests

```bash
.venv/bin/pytest backend/tests -q
cd frontend && npm test -- --run && npm run build
```
