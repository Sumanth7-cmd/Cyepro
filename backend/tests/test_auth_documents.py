import io
import uuid

import pymupdf as fitz


def register(client, name):
    email = f"{name.lower().replace(' ', '-')}-{uuid.uuid4().hex}@example.com"
    response = client.post("/api/auth/register", json={
        "name": name,
        "email": email,
        "password": "ValidationPassword123!",
    })
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}, email


def test_registration_auth_failure_private_upload_and_delete(tmp_path, isolated_client):
    client = isolated_client
    owner_headers, email = register(client, "Owner")
    other_headers, _ = register(client, "Other")

    assert client.post("/api/auth/login", json={"email": email, "password": "wrong"}).status_code == 401
    assert client.get("/api/documents").status_code in (401, 403)
    rejected = client.post(
        "/api/documents/upload",
        headers=owner_headers,
        files={"file": ("invalid.pdf", b"not a PDF", "application/pdf")},
    )
    assert rejected.status_code == 400

    pdf = fitz.open()
    pdf.new_page().insert_text((72, 72), "Synthetic test brochure content, not a vehicle fact.")
    content = io.BytesIO(pdf.tobytes()).getvalue()
    pdf.close()
    uploaded = client.post(
        "/api/documents/upload",
        headers=owner_headers,
        files={"file": ("private.pdf", content, "application/pdf")},
    )
    assert uploaded.status_code == 200
    document_id = uploaded.json()["id"]
    assert uploaded.json()["status"] == "completed"
    assert client.get(f"/api/documents/{document_id}", headers=owner_headers).status_code == 200
    assert client.get(f"/api/documents/{document_id}", headers=other_headers).status_code == 404
    assert client.get(f"/api/documents/{document_id}/file", headers=other_headers).status_code == 404
    assert all(item["id"] != document_id for item in client.get("/api/documents", headers=other_headers).json())

    assert client.delete(f"/api/documents/{document_id}", headers=owner_headers).json() == {"deleted": True}
    assert not (tmp_path / "uploads" / f"{document_id}.pdf").exists()
    assert client.get(f"/api/documents/{document_id}", headers=owner_headers).status_code == 404


def test_document_page_count_includes_pages_without_extractable_text(tmp_path, isolated_client):
    client = isolated_client
    owner_headers, _ = register(client, "Page count")

    pdf = fitz.open()
    pdf.new_page().insert_text((72, 72), "Digital page with enough readable text to avoid OCR.")
    pdf.new_page()
    content = io.BytesIO(pdf.tobytes()).getvalue()
    pdf.close()

    response = client.post(
        "/api/documents/upload",
        headers=owner_headers,
        files={"file": ("two-page.pdf", content, "application/pdf")},
    )

    assert response.status_code == 200
    assert response.json()["status"] == "completed"
    assert response.json()["page_count"] == 2


def test_health_checks_database(isolated_client):
    response = isolated_client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["database"] == "connected"
