import uuid

import pymupdf as fitz

def test_health(isolated_client):
    response = isolated_client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_register_login_and_profile_isolation(isolated_client):
    client = isolated_client
    email = f"driver-{uuid.uuid4().hex}@example.com"
    registration = client.post("/api/auth/register", json={
        "name": "Test Driver",
        "email": email,
        "password": "securepass123",
    })
    assert registration.status_code == 200
    login = client.post("/api/auth/login", json={
        "email": email,
        "password": "securepass123",
    })
    assert login.status_code == 200
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    assert client.get("/api/profile", headers=headers).status_code == 200
    assert isinstance(client.get("/api/documents", headers=headers).json(), list)


def test_pdf_upload_and_grounded_chat(tmp_path, isolated_client):
    client = isolated_client
    email = f"driver-{uuid.uuid4().hex}@example.com"
    registration = client.post("/api/auth/register", json={
        "name": "Test Driver",
        "email": email,
        "password": "securepass123",
    })
    headers = {"Authorization": f"Bearer {registration.json()['access_token']}"}
    pdf = fitz.open()
    page = pdf.new_page()
    page.insert_text((72, 72), "Hyundai test brochure. Engine displacement is 1497 cc. Six airbags are available.")
    path = tmp_path / "test-brochure.pdf"
    pdf.save(path)
    pdf.close()
    with path.open("rb") as source:
        response = client.post("/api/documents/upload", headers=headers, files={"file": ("test-brochure.pdf", source, "application/pdf")})
    assert response.status_code == 200
    assert response.json()["status"] == "completed"
    chat = client.post("/api/chat", headers=headers, json={"question": "What is the engine displacement?"})
    assert chat.status_code == 200
    assert chat.json()["sources"]
