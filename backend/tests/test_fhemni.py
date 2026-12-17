from pathlib import Path

from fastapi.testclient import TestClient
import pytest

from app import model_api
from app.case_routes import get_store
from app.case_store import CaseStore
from app.main import app

SAMPLES = Path(__file__).resolve().parents[1] / "app" / "data" / "samples"

@pytest.fixture()
def client(tmp_path, monkeypatch):
    store = CaseStore(tmp_path / "fhemni.sqlite3")
    app.dependency_overrides[get_store] = lambda: store
    for key in ("HAQQI_AI_API_KEY", "HAQQI_AI_BASE_URL", "HAQQI_AI_MODEL", "HAQQI_VISION_MODEL"):
        monkeypatch.delenv(key, raising=False)
    yield TestClient(app)
    app.dependency_overrides.clear()

def test_photo_analysis_returns_four_answers(client):
    response = client.post(
        "/fhemni/analyse",
        files={"file": ("photo-fictif.png", (SAMPLES / "photo-fictif.png").read_bytes(), "image/png")},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    reading = body["reading"]
    assert reading["case_id"] == body["case_id"]
    assert reading["provider"] == "deterministic"
    assert "pièces complémentaires" in reading["document_type"]["fr"]
    assert "DOS-2026-0142" in reading["summary"]["fr"]
    assert reading["summary"]["ar"].strip()
    assert len(reading["actions"]) >= 2
    deadline_actions = [action for action in reading["actions"] if action["deadline"]]
    assert deadline_actions and deadline_actions[0]["deadline"] == "22 décembre 2026"
    assert any(action["evidence"] for action in reading["actions"])
    assert "pièce" in reading["next_step"]["fr"].casefold()
    assert reading["missing"] == []

def test_pdf_analysis_works_and_keeps_case_private(client):
    response = client.post(
        "/fhemni/analyse",
        files={"file": ("complement.pdf", (SAMPLES / "complement.pdf").read_bytes(), "application/pdf")},
    )
    assert response.status_code == 200
    body = response.json()
    case_id, token = body["case_id"], body["access_token"]
    reading = client.get(f"/cases/{case_id}/reading", headers={"X-Case-Token": token})
    assert reading.status_code == 200
    assert reading.json()["summary"]["fr"] == body["reading"]["summary"]["fr"]
    assert client.get(f"/cases/{case_id}/reading").status_code == 404

def test_ambiguous_letter_is_flagged_not_guessed(client):
    response = client.post(
        "/fhemni/analyse",
        files={"file": ("ambigu.pdf", (SAMPLES / "ambigu.pdf").read_bytes(), "application/pdf")},
    )
    assert response.status_code == 200
    reading = response.json()["reading"]
    assert reading["missing"] and "DOS-2026-0201" in reading["missing"][0]["fr"]
    assert reading["uncertainties"]
    assert "ambigu" in reading["next_step"]["fr"].casefold() or "original" in reading["next_step"]["fr"].casefold()

def test_rejects_non_fictional_or_invalid_file(client):
    bad = client.post("/fhemni/analyse", files={"file": ("note.pdf", b"not a pdf", "application/pdf")})
    assert bad.status_code == 422
    assert "DOCUMENT FICTIF" not in bad.text

def test_llm_enrichment_checks_facts_and_rejects_unfounded(client, monkeypatch):
    monkeypatch.setenv("HAQQI_AI_API_KEY", "test-key")
    monkeypatch.setenv("HAQQI_AI_BASE_URL", "https://provider.invalid/v1")
    monkeypatch.setenv("HAQQI_AI_MODEL", "test-model")

    def fake_post(url, **kwargs):
        class R:
            def raise_for_status(self): pass
            def json(self):
                return {"choices": [{"message": {"content": '{"summary_fr": "Votre courrier fictif demande une copie du récépissé avant le 22 décembre 2026.", "summary_ar": "تطلب رسالتك نسخة من الإيصال قبل 22 ديسمبر 2026.", "next_step_fr": "Présentez la copie au service indiqué.", "next_step_ar": "قدّم النسخة للمصلحة المذكورة."}'}}]}
        return R()

    monkeypatch.setattr(model_api.httpx, "post", fake_post)
    response = client.post(
        "/fhemni/analyse",
        files={"file": ("complement.pdf", (SAMPLES / "complement.pdf").read_bytes(), "application/pdf")},
    )
    reading = response.json()["reading"]
    assert reading["provider"] == "llm"
    assert "22 décembre 2026" in reading["summary"]["fr"]

    def fake_unfounded(url, **kwargs):
        class R:
            def raise_for_status(self): pass
            def json(self):
                return {"choices": [{"message": {"content": '{"summary_fr": "Votre dossier sera accepté avant le 30 janvier 2027.", "summary_ar": "سيُقبل ملفك قبل 30 يناير 2027.", "next_step_fr": "Attendez la réponse.", "next_step_ar": "انتظر الجواب."}'}}]}
        return R()

    monkeypatch.setattr(model_api.httpx, "post", fake_unfounded)
    rejected = client.post(
        "/fhemni/analyse",
        files={"file": ("complement.pdf", (SAMPLES / "complement.pdf").read_bytes(), "application/pdf")},
    ).json()["reading"]
    assert rejected["provider"] == "deterministic"
    assert rejected["fallback_reason"] == "invalid_output"
    assert "janvier" not in rejected["summary"]["fr"]
