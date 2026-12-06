# Final Report

## Delivered

A runnable React/TypeScript frontend and FastAPI backend for a Hyundai Automotive AI Assistant. The application includes:

- JWT registration, login, logout, profile, protected frontend routes
- Real PDF upload, validation, private storage, extraction, chunking and status reporting
- User-owned documents and conversations
- Grounded chat with document/page/chunk citations
- Vehicle comparison and transparent recommendation workflows
- Responsive professional frontend
- SQLite local database and PostgreSQL/pgvector deployment configuration
- Docker Compose, CI, environment template and source documentation

## Verification

- Backend tests: 3 passed
- Frontend tests: 1 passed
- Frontend production build: passed
- Backend health probe: passed
- Frontend HTTP probe: passed

## Known limitations

- Provider API credentials are not present.
- No authorized brochure dataset was provided, so brochure-specific accuracy cannot be claimed.
- PostgreSQL/pgvector runtime was not started.
- OCR fallback requires Tesseract in the host environment.

## Git delivery

No remote push has been performed. A GitHub remote and push require explicit approval.
