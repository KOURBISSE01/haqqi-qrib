from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app import model_api
from app.main import app

SAMPLES = Path(__file__).resolve().parents[1] / "app" / "data" / "samples"
MODEL_ENV = (
    "HAQQI_AI_API_KEY", "HAQQI_AI_BASE_URL", "HAQQI_AI_MODEL",
    "HAQQI_VISION_MODEL", "HAQQI_STT_MODEL", "HAQQI_TTS_MODEL", "HAQQI_TTS_VOICE",
)


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("HAQQI_DB_PATH", str(tmp_path / "models.sqlite3"))
    for key in MODEL_ENV:
        monkeypatch.delenv(key, raising=False)
    return TestClient(app)


def configure(monkeypatch, **values):
    monkeypatch.setenv("HAQQI_AI_API_KEY", "test-key")
    monkeypatch.setenv("HAQQI_AI_BASE_URL", "https://provider.invalid/v1")
    for key, value in values.items():
        monkeypatch.setenv(key, value)


def response_json(payload):
    return SimpleNamespace(
        raise_for_status=lambda: None,
        json=lambda: payload,
        content=b"ID3-fake-mp3",
        headers={"content-type": "audio/mpeg"},
    )


def test_status_reports_unconfigured_capabilities_without_keys(client):
    status = client.get("/models/status").json()
    assert status["api_configured"] is False
    for capability in ("chat", "vision_ocr", "stt", "tts"):
        assert status[capability]["configured"] is False
    assert "test-key" not in str(status)


def test_status_reports_configured_models(client, monkeypatch):
    configure(
        monkeypatch,
        HAQQI_AI_MODEL="chat-model",
        HAQQI_VISION_MODEL="vision-model",
        HAQQI_STT_MODEL="stt-model",
        HAQQI_TTS_MODEL="tts-model",
    )
    status = client.get("/models/status").json()
    assert status["api_configured"] is True
    assert status["chat"] == {"configured": True, "model": "chat-model"}
    assert status["vision_ocr"] == {"configured": True, "model": "vision-model"}
    assert status["stt"] == {"configured": True, "model": "stt-model"}
    assert status["tts"]["configured"] is True
    assert status["tts"]["model"] == "tts-model"


def test_vision_ocr_calls_chat_completions_with_image(client, monkeypatch):
    configure(monkeypatch, HAQQI_VISION_MODEL="vision-model")
    calls = {}

    def fake_post(url, **kwargs):
        calls["url"] = url
        calls["payload"] = kwargs["json"]
        return response_json({"choices": [{"message": {"content": '{"text": "DOCUMENT FICTIF\\nRéférence : DOS-2026-0142"}'}}]})

    monkeypatch.setattr(model_api.httpx, "post", fake_post)
    created = client.post("/cases/samples", json={"sample_id": "scan"})
    assert created.status_code == 201
    body = created.json()
    case = client.get(f"/cases/{body['id']}", headers={"X-Case-Token": body["access_token"]}).json()
    document = case["documents"][0]
    assert document["extraction"] == "ocr"
    assert document["ocr_engine"] == "api"
    assert calls["url"] == "https://provider.invalid/v1/chat/completions"
    assert calls["payload"]["model"] == "vision-model"
    image_part = calls["payload"]["messages"][1]["content"][1]
    assert image_part["type"] == "image_url"
    assert image_part["image_url"]["url"].startswith("data:image/png;base64,")


def test_ocr_api_failure_falls_back_to_local_tesseract(client, monkeypatch):
    configure(monkeypatch, HAQQI_VISION_MODEL="vision-model")

    def failing_post(*args, **kwargs):
        raise model_api.httpx.ConnectError("vision unavailable")

    monkeypatch.setattr(model_api.httpx, "post", failing_post)
    created = client.post("/cases/samples", json={"sample_id": "scan"})
    assert created.status_code == 201
    body = created.json()
    case = client.get(f"/cases/{body['id']}", headers={"X-Case-Token": body["access_token"]}).json()
    assert case["documents"][0]["ocr_engine"] == "local"
    assert any(field["current_value"] == "DOS-2026-0142" for field in case["fields"])


def test_transcribe_returns_interpreted_transcript(client, monkeypatch):
    configure(monkeypatch, HAQQI_STT_MODEL="whisper-1")
    calls = {}

    def fake_post(url, **kwargs):
        calls["url"] = url
        calls["files"] = kwargs["files"]
        calls["data"] = kwargs["data"]
        return response_json({"text": "bghit nsejjel f RNP 3afak"})

    monkeypatch.setattr(model_api.httpx, "post", fake_post)
    response = client.post(
        "/voice/transcribe",
        files={"audio": ("voice.webm", b"fake-webm-bytes", "audio/webm")},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["intent"] == "find_service"
    assert payload["service_id"] == "rnp-inscription"
    assert payload["language_detected"] == "darija"
    assert calls["url"] == "https://provider.invalid/v1/audio/transcriptions"
    assert calls["data"]["model"] == "whisper-1"


def test_transcribe_unconfigured_and_oversized(client):
    unconfigured = client.post(
        "/voice/transcribe",
        files={"audio": ("voice.webm", b"x", "audio/webm")},
    )
    assert unconfigured.status_code == 503
    assert unconfigured.json()["detail"] == "transcription_not_configured"
    empty = client.post("/voice/transcribe", files={"audio": ("voice.webm", b"", "audio/webm")})
    assert empty.status_code in (422, 503)


def test_speak_returns_audio_from_api(client, monkeypatch):
    configure(monkeypatch, HAQQI_TTS_MODEL="tts-model", HAQQI_TTS_VOICE="nova")

    def fake_post(url, **kwargs):
        assert url == "https://provider.invalid/v1/audio/speech"
        assert kwargs["json"] == {
            "model": "tts-model", "voice": "nova", "input": "Bonjour", "response_format": "mp3",
        }
        return response_json({})

    monkeypatch.setattr(model_api.httpx, "post", fake_post)
    response = client.post("/voice/speak", json={"transcript": "Bonjour"})
    assert response.status_code == 200
    assert response.content == b"ID3-fake-mp3"
    assert response.headers["content-type"].startswith("audio/")


def test_speak_unconfigured(client):
    response = client.post("/voice/speak", json={"transcript": "Bonjour"})
    assert response.status_code == 503
    assert response.json()["detail"] == "tts_not_configured"
    assert client.post("/voice/speak", json={"transcript": "   "}).status_code == 422
