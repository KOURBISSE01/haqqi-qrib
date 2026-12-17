from types import SimpleNamespace

from fastapi.testclient import TestClient
import pytest

from app import model_api
from app.main import app


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("HAQQI_DB_PATH", str(tmp_path / "ai.sqlite3"))
    for key in ("HAQQI_AI_API_KEY", "HAQQI_AI_BASE_URL", "HAQQI_AI_MODEL"):
        monkeypatch.delenv(key, raising=False)
    return TestClient(app)


def make_case(client, sample="complement"):
    created = client.post("/cases/samples", json={"sample_id": sample})
    assert created.status_code == 201
    body = created.json()
    return body["id"], {"X-Case-Token": body["access_token"]}


def fake_response(content: str):
    return SimpleNamespace(
        raise_for_status=lambda: None,
        json=lambda: {"choices": [{"message": {"content": content}}]},
    )


def test_scanned_fictional_pdf_uses_local_ocr_and_marks_provenance(client):
    case_id, headers = make_case(client, "scan")
    case = client.get(f"/cases/{case_id}", headers=headers).json()
    document = case["documents"][0]
    assert document["filename"] == "scan.pdf"
    assert document["extraction"] == "ocr"
    assert document["ocr_pages"] == [1]
    fields = {field["key"]: field for field in case["fields"]}
    assert fields["reference"]["current_value"] == "DOS-2026-0142"
    assert fields["date_limite"]["current_value"] == "22 décembre 2026"
    assert fields["piece_demandee"]["current_value"] == "Copie du récépissé de dépôt"
    assert all(field["source"] == "ocr" for field in fields.values())


def test_text_pdf_does_not_claim_ocr(client):
    case_id, headers = make_case(client, "complement")
    case = client.get(f"/cases/{case_id}", headers=headers).json()
    assert case["documents"][0]["extraction"] == "text"
    assert case["documents"][0]["ocr_pages"] == []
    assert all(field["source"] == "text" for field in case["fields"])


def test_plan_falls_back_to_deterministic_without_ai_configuration(client):
    case_id, headers = make_case(client)
    plan = client.get(f"/cases/{case_id}/plan", headers=headers).json()
    assert plan["provider"] == "deterministic"
    assert plan["model"] is None
    assert plan["fallback_reason"] is None


def test_plan_uses_llm_when_configured_and_valid(client, monkeypatch):
    case_id, headers = make_case(client)
    base = client.get(f"/cases/{case_id}/plan", headers=headers).json()
    monkeypatch.setenv("HAQQI_AI_API_KEY", "test-key")
    monkeypatch.setenv("HAQQI_AI_BASE_URL", "https://provider.invalid/v1")
    monkeypatch.setenv("HAQQI_AI_MODEL", "test-model")

    def fake_post(url, **kwargs):
        assert url == "https://provider.invalid/v1/chat/completions"
        assert kwargs["headers"]["Authorization"] == "Bearer test-key"
        return fake_response(
            '{"explanation_fr":"Votre courrier fictif mentionne le dossier DOS-2026-0142 et une date limite au 22 décembre 2026.",'
            '"explanation_ar":"تشير رسالتك الافتراضية إلى الملف DOS-2026-0142 وإلى أجل 22 décembre 2026."}'
        )

    monkeypatch.setattr(model_api.httpx, "post", fake_post)
    plan = client.get(f"/cases/{case_id}/plan", headers=headers).json()
    assert plan["provider"] == "llm"
    assert plan["model"] == "test-model"
    assert "DOS-2026-0142" in plan["explanation"]["text"]["fr"]
    assert plan["checklist"] == base["checklist"]


def test_llm_output_may_restate_the_letter_date(client, monkeypatch):
    """La date du courrier figure dans l'explication déterministe, pas dans la checklist."""
    case_id, headers = make_case(client)
    monkeypatch.setenv("HAQQI_AI_API_KEY", "test-key")
    monkeypatch.setenv("HAQQI_AI_BASE_URL", "https://provider.invalid/v1")
    monkeypatch.setenv("HAQQI_AI_MODEL", "test-model")
    monkeypatch.setattr(
        model_api.httpx,
        "post",
        lambda *args, **kwargs: fake_response(
            '{"explanation_fr":"Le courrier daté du 12 décembre 2026 demande une copie du récépissé avant le 22 décembre 2026.",'
            '"explanation_ar":"الرسالة المؤرخة في 12 ديسمبر 2026 تطلب نسخة من الإيصال قبل 22 ديسمبر 2026."}'
        ),
    )
    plan = client.get(f"/cases/{case_id}/plan", headers=headers).json()
    assert plan["provider"] == "llm"
    assert plan["fallback_reason"] is None


def test_llm_output_with_unfounded_claim_is_rejected(client, monkeypatch):
    case_id, headers = make_case(client)
    monkeypatch.setenv("HAQQI_AI_API_KEY", "test-key")
    monkeypatch.setenv("HAQQI_AI_BASE_URL", "https://provider.invalid/v1")
    monkeypatch.setenv("HAQQI_AI_MODEL", "test-model")
    monkeypatch.setattr(
        model_api.httpx,
        "post",
        lambda *args, **kwargs: fake_response(
            '{"explanation_fr":"Vous êtes éligible et votre droit est confirmé.",'
            '"explanation_ar":"أنت مؤهل."}'
        ),
    )
    plan = client.get(f"/cases/{case_id}/plan", headers=headers).json()
    assert plan["provider"] == "deterministic"
    assert plan["fallback_reason"] == "invalid_output"
    assert "éligible" not in plan["explanation"]["text"]["fr"]


def test_llm_provider_failure_falls_back_without_fake_result(client, monkeypatch):
    case_id, headers = make_case(client)
    monkeypatch.setenv("HAQQI_AI_API_KEY", "test-key")
    monkeypatch.setenv("HAQQI_AI_BASE_URL", "https://provider.invalid/v1")
    monkeypatch.setenv("HAQQI_AI_MODEL", "test-model")

    def failing_post(*args, **kwargs):
        raise model_api.httpx.ConnectError("provider unavailable")

    monkeypatch.setattr(model_api.httpx, "post", failing_post)
    plan = client.get(f"/cases/{case_id}/plan", headers=headers).json()
    assert plan["provider"] == "deterministic"
    assert plan["fallback_reason"] == "provider_error"
    assert "DOS-2026-0142" in plan["explanation"]["text"]["fr"]
