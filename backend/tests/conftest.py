import pytest

MODEL_ENV = (
    "HAQQI_AI_API_KEY", "HAQQI_API_KEY", "HAQQI_AI_BASE_URL", "HAQQI_AI_API_BASE_URL",
    "HAQQI_AI_BASE_URL", "HAQQI_BASE_URL", "HAQQI_AI_MODEL", "HAQQI_CHAT_MODEL",
    "HAQQI_VISION_MODEL", "HAQQI_OCR_MODEL", "HAQQI_STT_MODEL", "HAQQI_TRANSCRIBE_MODEL",
    "HAQQI_TTS_MODEL", "HAQQI_TTS_VOICE",
)


@pytest.fixture(autouse=True)
def _no_real_model_provider(monkeypatch):
    """Un backend/.env réel ne doit jamais rendre les tests dépendants du réseau."""
    for name in MODEL_ENV:
        monkeypatch.delenv(name, raising=False)
