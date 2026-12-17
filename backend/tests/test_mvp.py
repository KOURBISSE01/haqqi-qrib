from fastapi.testclient import TestClient

from app import mvp
from app.main import app

client = TestClient(app)


def test_clean_letter_has_three_explanations_deadline_and_actions():
    response = client.get("/mvp/letters/clean")
    assert response.status_code == 200
    letter = response.json()
    assert letter["fictional"] is True
    assert [line["key"] for line in letter["lines"]] == ["a", "b", "c", "d"]
    assert letter["lines"][3]["blurred"] is False
    assert letter["deadline"] == {
        "status": "readable", "date": "2026-12-30",
        "fr": "30 décembre 2026", "ar": "30 دجنبر 2026",
    }
    assert set(letter["explanations"]["fr"]) == {"a", "b", "c", "d"}
    assert set(letter["explanations"]["ar"]) == {"a", "b", "c", "d"}
    assert [action["id"] for action in letter["actions"]] == ["photo", "numero", "depot"]
    assert all(action["ai_generated"] is False for action in letter["actions"])


def test_blurred_letter_never_states_a_date():
    letter = client.get("/mvp/letters/blurred").json()
    assert letter["lines"][3]["blurred"] is True
    assert "2026" not in letter["lines"][3]["text"]
    assert letter["deadline"]["status"] == "unreadable"
    assert letter["deadline"]["date"] is None
    assert "devine" in letter["explanations"]["fr"]["d"]
    assert "2026" not in " ".join(letter["explanations"]["fr"].values())


def test_unknown_letter_version_is_404():
    assert client.get("/mvp/letters/other").status_code == 404


def test_ai_analysis_without_configuration_is_503(monkeypatch):
    monkeypatch.delenv("HAQQI_AI_API_KEY", raising=False)
    monkeypatch.delenv("HAQQI_API_KEY", raising=False)
    response = client.post("/mvp/analyze", json={"text": "Veuillez fournir une photo du lampadaire avant le 30 décembre 2026."})
    assert response.status_code == 503
    assert response.json()["detail"] == "not_configured"


def test_ai_analysis_rejects_unquoted_explanation(monkeypatch):
    monkeypatch.setenv("HAQQI_AI_API_KEY", "test")
    monkeypatch.setenv("HAQQI_AI_BASE_URL", "https://example.test/v1")
    monkeypatch.setenv("HAQQI_AI_MODEL", "test-model")
    monkeypatch.setattr(mvp.model_api, "chat_json", lambda *args, **kwargs: {
        "explanations": [{
            "key": "a", "text_fr": "Vous avez gagné.", "text_ar": "لقد فزتم.",
            "quote": "Phrase absente du courrier.",
        }],
        "actions": [{"fr": "Aller au guichet", "ar": "الذهاب إلى الشباك"}],
    })
    response = client.post("/mvp/analyze", json={"text": "Veuillez fournir une photo du lampadaire avant le 30 décembre 2026."})
    assert response.status_code == 422
    assert response.json()["detail"] == "invalid_response"


def test_ai_analysis_accepts_quoted_explanation(monkeypatch):
    monkeypatch.setenv("HAQQI_AI_API_KEY", "test")
    monkeypatch.setenv("HAQQI_AI_BASE_URL", "https://example.test/v1")
    monkeypatch.setenv("HAQQI_AI_MODEL", "test-model")
    letter = "Veuillez fournir une photo du lampadaire avant le 30 décembre 2026."
    monkeypatch.setattr(mvp.model_api, "chat_json", lambda *args, **kwargs: {
        "explanations": [{
            "key": "a", "text_fr": "Il faut une photo du lampadaire.",
            "text_ar": "يلزم تقديم صورة لعمود الإنارة.",
            "quote": "fournir une photo du lampadaire",
        }],
        "actions": [{"fr": "Prendre une photo", "ar": "التقاط صورة"}],
    })
    response = client.post("/mvp/analyze", json={"text": letter})
    assert response.status_code == 200
    payload = response.json()
    assert payload["provider"] == "llm"
    assert payload["explanations"][0]["quote"] == "fournir une photo du lampadaire"
    assert payload["actions"][0]["ai_generated"] is True
