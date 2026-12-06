from fastapi.testclient import TestClient
import fitz

from app.main import app


client = TestClient(app)


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_register_login_and_profile_isolation():
    registration = client.post("/api/auth/register", json={
        "name": "Test Driver",
        "email": "driver@example.com",
        "password": "securepass123",
    })
    assert registration.status_code in (200, 409)
    login = client.post("/api/auth/login", json={
        "email": "driver@example.com",
        "password": "securepass123",
    })
    assert login.status_code == 200
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    assert client.get("/api/profile", headers=headers).status_code == 200
    assert isinstance(client.get("/api/documents", headers=headers).json(), list)


def test_pdf_upload_and_grounded_chat(tmp_path):
    login = client.post("/api/auth/login", json={
        "email": "driver@example.com",
        "password": "securepass123",
    })
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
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
