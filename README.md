# Hyundai Automotive AI Assistant

A document-grounded web application for uploading Hyundai vehicle brochures, asking questions with page-level source links, and exploring evidence-based comparison and recommendation workflows.

> This is an independent project and is not affiliated with or endorsed by Hyundai Motor Company. Use only brochures you are authorized to process.

## Features

- Email/password registration and JWT-protected workspace routes
- Per-user private PDF storage, extraction, page metadata, chunking, and deletion
- PyMuPDF text extraction with Tesseract OCR fallback for scanned pages
- Gemini embeddings when configured, with a deterministic local lexical-vector fallback
- User-scoped retrieval and brochure-grounded answers through Groq or Gemini
- Conversation history and clickable source cards that open the referenced PDF page
- Evidence-oriented vehicle comparison and recommendation screens
- Responsive React interface, Docker Compose, and CI workflows

## Architecture

```text
React + TypeScript + Vite
        │ HTTP / JWT
        ▼
FastAPI ─────────────── Groq / Gemini (optional)
   │                         ▲
   ├── SQLAlchemy            │ answer generation / embeddings
   ├── SQLite or PostgreSQL + pgvector
   └── private PDF storage
          │
          ├── PyMuPDF page extraction
          └── Tesseract OCR fallback
```

### Technology stack

- Frontend: React 18, TypeScript, React Router, Vite, Axios
- Backend: Python 3.12, FastAPI, SQLAlchemy, PyMuPDF, PyJWT-compatible `python-jose`
- Data: SQLite for local development; PostgreSQL with pgvector for container deployment
- AI: Groq or Gemini answer generation; Gemini embeddings are optional
- OCR: Tesseract and Pillow
- Deployment: Docker Compose, Nginx static frontend, GitHub Actions

### RAG workflow

1. Validate and store an uploaded PDF under a generated file identifier.
2. Extract text per PDF page; attempt OCR for pages with little extractable text.
3. Split page text into overlapping chunks and store page/chunk metadata.
4. Create 384-dimensional embeddings with Gemini when configured, otherwise use the local lexical-hash fallback.
5. Retrieve only the signed-in user's chunks, matching the query's embedding model; PostgreSQL uses pgvector distance and SQLite uses cosine similarity.
6. Answer from retrieved evidence. If no evidence matches, return an explicit insufficient-evidence response. When no LLM credentials are configured, an extractive answer is used.
7. Return source cards from retrieved chunks; selecting one opens the private PDF at its page.

## Requirements

- Python 3.12+
- Node.js 22.12+ and npm (Vite 8 and Vitest 5 require a current Node runtime)
- Tesseract OCR for scanned PDFs when running the backend directly; the backend Docker image installs it
- Docker Engine and Compose for the full containerized stack
- Optional: Groq or Gemini credentials for provider-generated answers; Gemini credentials also enable semantic embeddings

## Run locally

### Linux and macOS

```bash
cp .env.example .env
# Replace the placeholder JWT_SECRET with a random value before using the app beyond local testing.
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
.venv/bin/uvicorn app.main:app --app-dir backend --env-file .env --reload --host 127.0.0.1 --port 8000
```

In another terminal:

```bash
cd frontend
npm ci
npm run dev -- --host 127.0.0.1
```

Open <http://127.0.0.1:5173>. The default local API URL is `http://localhost:8000/api`.

### Windows PowerShell

```powershell
Copy-Item .env.example .env
# Edit .env and replace JWT_SECRET before using the app beyond local testing.
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\uvicorn.exe app.main:app --app-dir backend --env-file .env --reload --host 127.0.0.1 --port 8000
```

In a second PowerShell window:

```powershell
Set-Location frontend
npm ci
npm run dev -- --host 127.0.0.1
```

Set `GROQ_API_KEY` or `GEMINI_API_KEY` in `.env` for provider-generated answers. To use OCR outside Docker, install Tesseract and make its executable available on `PATH`.

## Environment configuration

`.env.example` contains placeholders only. It defaults to SQLite for local backend development. For container deployment, Compose reads `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD` to build the internal PostgreSQL connection string; set a URL-safe password. Set a random `JWT_SECRET` of at least 32 characters. The backend requires `JWT_SECRET` in every environment, and production rejects missing or placeholder secrets.

Relevant settings:

| Variable | Purpose |
|---|---|
| `JWT_SECRET` | Signs seven-day access tokens; use a random value |
| `APP_ENV` | `production` enables strict JWT secret validation |
| `DATABASE_URL` | SQLAlchemy URL for direct/local backend runs |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Compose PostgreSQL credentials |
| `GROQ_API_KEY`, `GROQ_MODEL` | Optional Groq answer provider |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional Gemini answer provider |
| `GEMINI_EMBEDDING_MODEL` | Gemini embedding model |
| `RETRIEVAL_MIN_SIMILARITY` | Minimum cosine-similarity threshold |
| `CORS_ORIGINS` | Comma-separated frontend origins |
| `VITE_API_BASE_URL` | API URL embedded in the frontend build |

Never commit `.env`, provider credentials, database passwords, or private brochures.

## Docker deployment

1. Copy `.env.example` to `.env`.
2. Set a strong `JWT_SECRET`, replace the PostgreSQL password with a URL-safe value, and set `APP_ENV=production`.
3. Build and start the full stack:

   ```bash
   docker compose up --build
   ```

4. Open <http://localhost:5173>. The API health check is at <http://localhost:8000/api/health>.

`docker compose down` stops the services but preserves the PostgreSQL volume and uploaded PDFs. Back up persistent data before removing volumes. For a public deployment, set `VITE_API_BASE_URL` to the externally reachable API URL at frontend build time and set `CORS_ORIGINS` to the deployed frontend origin.

## Tests and checks

```bash
DATABASE_URL=sqlite:// .venv/bin/pytest backend/tests -q
cd frontend
npm test
npx tsc --noEmit
npm run build
```

The backend tests use generated synthetic PDFs and isolated SQLite databases; they do not depend on private brochures or external AI credentials.

## Current limitations

- No authorized Hyundai brochure dataset is included; accuracy against production brochures is not assessed.
- OCR requires the Tesseract executable. Host OCR was unavailable during review, but a synthetic scanned PDF was successfully OCR-processed through the Docker image.
- Provider API credentials were not configured during validation. No real Groq or Gemini answer/embedding call was made.
- PostgreSQL/pgvector was validated using an isolated Docker Compose database and synthetic PDFs; no external or production database was tested.
- The app creates tables with SQLAlchemy `create_all`; there are no versioned database migrations yet.
- Comparison currently reports source pages rather than extracting a complete normalized specification matrix.
- Recommendations use transparent keyword evidence matching. Budget, seating, usage, comfort, and technology requirements are reported as unknown rather than calculated.
- Source cards are tied to retrieved database chunks. Model-written citation text is not separately parsed or verified.
- Browser-based end-to-end and visual review were not completed; frontend checks cover tests, type checking, production build, and HTTP response only.
- No screenshot image is included in the repository.
- The release history was rewritten to remove prior development-only Compose credentials and a hard-coded JWT fallback. Rotate the database password and invalidate/reissue JWTs if those defaults were ever used in a shared or deployed environment.
