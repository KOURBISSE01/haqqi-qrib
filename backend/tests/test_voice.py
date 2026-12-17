from fastapi.testclient import TestClient
import pytest

from app.main import app
from app.voice import interpret_voice, normalize_text

client = TestClient(app)


@pytest.mark.parametrize(
    ("transcript", "service_id"),
    [
        ("Bghit nsejjel f RNP 3afak", "rnp-inscription"),
        ("Chno ndir bach nsejjel f السجل الوطني للسكان", "rnp-inscription"),
        ("wach 3ndi AMO tadamon", "amo-tadamon"),
        ("kifach ndir chikaya f CNSS", "cnss-reclamation"),
        ("شكاية على الصندوق الوطني للضمان الاجتماعي", "cnss-reclamation"),
        ("bghit n3ref tadamon", "amo-tadamon"),
        ("bghit n3ref aide sociale", "asd-demande"),
        ("kifach nsejjel f rsu", "rsu-inscription"),
        ("bghit n3ref permis de conduire", "permis-conduire"),
        ("chikaya 3la l administration", "chikaya-national"),
        ("bghit n3ref amo salarie", "amo-salarie"),
    ],
)
def test_darija_intents_route_to_expected_service(transcript, service_id):
    result = interpret_voice(transcript)
    assert result.intent == "find_service"
    assert result.service_id == service_id
    assert result.confidence >= 0.5
    assert result.response["ar"] and result.response["fr"]


def test_darija_language_detection():
    assert interpret_voice("bghit nsejjel f rnp").language_detected == "darija"
    assert interpret_voice("أريد التسجيل في السجل الوطني للسكان").language_detected == "ar"
    assert interpret_voice("بغيت nsejjel f RNP").language_detected == "mixed"
    assert interpret_voice("Je veux préparer mon inscription au RNP").language_detected == "fr"


def test_read_aloud_intent():
    result = interpret_voice("Qra liya had l khatra 3afak")
    assert result.intent == "read_aloud"
    assert result.service_id is None


def test_unknown_does_not_invent_a_service():
    result = interpret_voice("bla bla bla quelque chose de très vague")
    assert result.intent == "unknown"
    assert result.service_id is None
    assert result.confidence == 0.0


def test_greeting_is_recognized_without_routing():
    result = interpret_voice("Salam a khoya")
    assert result.intent == "greeting"
    assert result.service_id is None


def test_arabic_normalization_and_diacritics():
    assert normalize_text("أهلاً بِكُم") == normalize_text("اهلا بكم")


def test_voice_http_endpoint_and_empty_input():
    response = client.post("/voice/interpret", json={"transcript": "bghit nsejjel f rnp"})
    assert response.status_code == 200
    assert response.json()["service_id"] == "rnp-inscription"
    assert client.post("/voice/interpret", json={"transcript": "   "}).status_code == 422
    assert client.post("/voice/interpret", json={"transcript": "x" * 501}).status_code == 422
