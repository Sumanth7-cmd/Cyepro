import io
import uuid

import pymupdf as fitz


def test_comparison_and_recommendation_are_user_scoped(isolated_client):
    client = isolated_client
    registration = client.post("/api/auth/register", json={
        "name": "Compare tester",
        "email": f"compare-{uuid.uuid4().hex}@example.com",
        "password": "ValidationPassword123!",
    })
    headers = {"Authorization": f"Bearer {registration.json()['access_token']}"}
    other_registration = client.post("/api/auth/register", json={
        "name": "Other tester",
        "email": f"other-{uuid.uuid4().hex}@example.com",
        "password": "ValidationPassword123!",
    })
    other_headers = {"Authorization": f"Bearer {other_registration.json()['access_token']}"}

    for filename, text in (
        ("Model-Alpha.pdf", "Synthetic fixture only. Engine displacement 1497 cc, petrol, manual."),
        ("Model-Beta.pdf", "Synthetic fixture only. Engine displacement 1998 cc, diesel, automatic."),
    ):
        pdf = fitz.open()
        pdf.new_page().insert_text((72, 72), text)
        content = io.BytesIO(pdf.tobytes()).getvalue()
        pdf.close()
        response = client.post(
            "/api/documents/upload",
            headers=headers,
            files={"file": (filename, content, "application/pdf")},
        )
        assert response.json()["status"] == "completed"

    vehicles = client.get("/api/vehicles", headers=headers).json()
    assert {item["name"] for item in vehicles} == {"Model-Alpha", "Model-Beta"}
    comparison = client.post("/api/compare", headers=headers, json={
        "vehicles": ["Model-Alpha", "Model-Beta"],
    })
    assert comparison.status_code == 200
    assert len(comparison.json()["comparisons"]) == 2
    assert all(result["sources"] for result in comparison.json()["comparisons"])

    recommendation = client.post("/api/recommendations", headers=headers, json={
        "fuel": "petrol",
        "transmission": "manual",
        "budget": "under 20 lakh",
        "family_size": 4,
        "usage": "family commute",
        "safety_priority": True,
        "comfort_priority": True,
        "technology_priority": True,
    })
    assert recommendation.status_code == 200
    assert len(recommendation.json()["candidates"]) == 2
    assert all(candidate["sources"] for candidate in recommendation.json()["candidates"])
    assert all(
        any("not verified" in unknown.lower() or "not evaluated" in unknown.lower() or "not calculated" in unknown.lower() for unknown in candidate["unknown_requirements"])
        for candidate in recommendation.json()["candidates"]
    )
    assert all(
        any("budget compatibility" in unknown.lower() for unknown in candidate["unknown_requirements"])
        and any("family size" in unknown.lower() for unknown in candidate["unknown_requirements"])
        for candidate in recommendation.json()["candidates"]
    )
    assert client.get("/api/vehicles", headers=other_headers).json() == []
