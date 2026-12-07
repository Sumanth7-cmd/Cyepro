import io
import uuid

import pymupdf as fitz


def test_grounding_citations_followups_and_persisted_history(isolated_client, monkeypatch):
    client = isolated_client
    registration = client.post("/api/auth/register", json={
        "name": "RAG tester",
        "email": f"rag-{uuid.uuid4().hex}@example.com",
        "password": "ValidationPassword123!",
    })
    headers = {"Authorization": f"Bearer {registration.json()['access_token']}"}

    pdf = fitz.open()
    pdf.new_page().insert_text((72, 72), "Synthetic fixture only. Alpha engine displacement is 1497 cc.")
    pdf.new_page().insert_text((72, 72), "Synthetic fixture only. Alpha safety has six airbags.")
    content = io.BytesIO(pdf.tobytes()).getvalue()
    pdf.close()
    upload = client.post("/api/documents/upload", headers=headers, files={"file": ("alpha.pdf", content, "application/pdf")})
    assert upload.json()["status"] == "completed"
    document_id = upload.json()["id"]

    first = client.post("/api/chat", headers=headers, json={
        "question": "What is the engine displacement?",
        "document_ids": [document_id],
    }).json()
    assert "1497 cc" in first["answer"]
    assert first["sources"]
    assert all(source["document_id"] == document_id for source in first["sources"])
    assert {source["page_number"] for source in first["sources"]} == {1}

    followup = client.post("/api/chat", headers=headers, json={
        "question": "What about its safety?",
        "conversation_id": first["conversation_id"],
        "document_ids": [document_id],
    }).json()
    assert "six airbags" in followup["answer"]
    assert {source["page_number"] for source in followup["sources"]} == {2}

    missing = client.post("/api/chat", headers=headers, json={
        "question": "What about its mileage?",
        "conversation_id": first["conversation_id"],
        "document_ids": [document_id],
    }).json()
    assert "do not provide sufficient information" in missing["answer"]
    assert missing["sources"] == []

    history = client.get(f"/api/conversations/{first['conversation_id']}", headers=headers)
    assert history.status_code == 200
    assert [message["role"] for message in history.json()["messages"]] == [
        "user", "assistant", "user", "assistant", "user", "assistant",
    ]

    from app import main

    async def use_different_embedding_model(text):
        return main.hash_embedding(text), "test-only-different-model"

    monkeypatch.setattr(main, "generate_embedding", use_different_embedding_model)
    mismatched = client.post("/api/chat", headers=headers, json={
        "question": "What is the engine displacement?",
        "document_ids": [document_id],
    }).json()
    assert "do not provide sufficient information" in mismatched["answer"]
    assert mismatched["sources"] == []
