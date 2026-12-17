"""Client unique pour les modèles via API compatible OpenAI.

Aucune clé n'est exposée au navigateur. Les capacités non configurées sont
signalées par /models/status et les appelants retombent sur leur moteur local
ou sur le navigateur quand cela est possible.
"""

from __future__ import annotations

import base64
import json
import os
import re
from pathlib import Path
from typing import Any

import httpx


def _load_env_file() -> None:
    """Charge backend/.env sans écraser les variables déjà définies."""
    env_path = Path(__file__).resolve().parents[1] / ".env"
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


_load_env_file()


class ModelError(Exception):
    def __init__(self, code: str, message: str = ""):
        super().__init__(message or code)
        self.code = code
        self.message = message or code


def _setting(*names: str) -> str:
    for name in names:
        value = os.environ.get(name, "").strip()
        if value:
            return value
    return ""


def api_credentials() -> tuple[str, str] | None:
    api_key = _setting("HAQQI_AI_API_KEY", "HAQQI_API_KEY")
    base_url = _setting("HAQQI_AI_BASE_URL", "HAQQI_API_BASE_URL", "HAQQI_BASE_URL").rstrip("/")
    if not api_key or not base_url:
        return None
    return api_key, base_url


def chat_model() -> str | None:
    return _setting("HAQQI_AI_MODEL", "HAQQI_CHAT_MODEL") or None


def vision_model() -> str | None:
    # Un modèle multimodal unique peut servir au chat et à l'OCR si aucun
    # modèle vision dédié n'est configuré.
    return _setting("HAQQI_VISION_MODEL", "HAQQI_OCR_MODEL", "HAQQI_AI_MODEL", "HAQQI_CHAT_MODEL") or None


def stt_model() -> str | None:
    return _setting("HAQQI_STT_MODEL", "HAQQI_TRANSCRIBE_MODEL") or None


def tts_model() -> str | None:
    return _setting("HAQQI_TTS_MODEL") or None


def tts_voice() -> str:
    return _setting("HAQQI_TTS_VOICE") or "alloy"


def capabilities() -> dict[str, Any]:
    configured = api_credentials() is not None
    return {
        "api_configured": configured,
        "chat": {"configured": configured and chat_model() is not None, "model": chat_model()},
        "vision_ocr": {"configured": configured and vision_model() is not None, "model": vision_model()},
        "stt": {"configured": configured and stt_model() is not None, "model": stt_model()},
        "tts": {"configured": configured and tts_model() is not None, "model": tts_model(), "voice": tts_voice()},
    }


def _auth_headers(api_key: str, json_content: bool = True) -> dict[str, str]:
    headers = {"Authorization": f"Bearer {api_key}"}
    if json_content:
        headers["Content-Type"] = "application/json"
    return headers


def _parse_json_content(content: str) -> dict[str, Any]:
    text = content.strip()
    fenced = re.match(r"^```(?:json)?\s*(.*?)\s*```$", text, flags=re.DOTALL | re.IGNORECASE)
    if fenced:
        text = fenced.group(1).strip()
    try:
        payload = json.loads(text)
    except json.JSONDecodeError as exc:
        raise ModelError("invalid_response", "Le modèle n'a pas renvoyé de JSON valide.") from exc
    if not isinstance(payload, dict):
        raise ModelError("invalid_response", "La réponse du modèle doit être un objet JSON.")
    return payload


def chat_json(
    messages: list[dict[str, Any]],
    *,
    model: str | None = None,
    temperature: float = 0.1,
    timeout: float = 15,
) -> dict[str, Any]:
    credentials = api_credentials()
    selected_model = model or chat_model()
    if credentials is None or selected_model is None:
        raise ModelError("not_configured", "Le modèle de chat n'est pas configuré.")
    api_key, base_url = credentials
    try:
        response = httpx.post(
            f"{base_url}/chat/completions",
            headers=_auth_headers(api_key),
            json={
                "model": selected_model,
                "messages": messages,
                "temperature": temperature,
                "response_format": {"type": "json_object"},
            },
            timeout=timeout,
        )
        response.raise_for_status()
        content = response.json()["choices"][0]["message"]["content"]
        if not isinstance(content, str):
            raise ModelError("invalid_response", "Contenu du modèle invalide.")
        return _parse_json_content(content)
    except ModelError:
        raise
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
        raise ModelError("provider_error", "Le fournisseur de modèle est indisponible.") from exc


def vision_ocr(image: bytes, *, model: str | None = None, timeout: float = 60, mime: str = "image/png") -> str:
    credentials = api_credentials()
    selected_model = model or vision_model()
    if credentials is None or selected_model is None:
        raise ModelError("not_configured", "Le modèle vision n'est pas configuré.")
    api_key, base_url = credentials
    data_uri = f"data:{mime};base64," + base64.b64encode(image).decode("ascii")
    prompt = (
        "Transcris fidèlement et intégralement le texte visible sur cette page de document. "
        "Conserve les libellés, les chiffres, les accents et la mention DOCUMENT FICTIF. "
        "N'invente aucune valeur et ne complète aucun champ absent. "
        'Réponds en JSON strict avec une seule clé "text" contenant le texte transcrit.'
    )
    try:
        response = httpx.post(
            f"{base_url}/chat/completions",
            headers=_auth_headers(api_key),
            json={
                "model": selected_model,
                "messages": [
                    {"role": "system", "content": "Tu es un moteur OCR. Tu réponds uniquement en JSON valide."},
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": prompt},
                            {"type": "image_url", "image_url": {"url": data_uri}},
                        ],
                    },
                ],
                "temperature": 0,
                "response_format": {"type": "json_object"},
            },
            timeout=timeout,
        )
        response.raise_for_status()
        content = response.json()["choices"][0]["message"]["content"]
        if not isinstance(content, str):
            raise ModelError("invalid_response", "Contenu OCR invalide.")
        payload = _parse_json_content(content)
        text = payload.get("text")
        if not isinstance(text, str) or not text.strip():
            raise ModelError("invalid_response", "Transcription OCR vide.")
        return text.strip()
    except ModelError:
        raise
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
        raise ModelError("provider_error", "Le modèle vision est indisponible.") from exc


def transcribe_audio(
    audio: bytes,
    filename: str,
    *,
    model: str | None = None,
    language: str | None = None,
    timeout: float = 60,
) -> str:
    credentials = api_credentials()
    selected_model = model or stt_model()
    if credentials is None or selected_model is None:
        raise ModelError("not_configured", "Le modèle de transcription n'est pas configuré.")
    api_key, base_url = credentials
    data: dict[str, str] = {"model": selected_model, "response_format": "json"}
    if language:
        data["language"] = language
    try:
        response = httpx.post(
            f"{base_url}/audio/transcriptions",
            headers=_auth_headers(api_key, json_content=False),
            files={"file": (filename, audio, "application/octet-stream")},
            data=data,
            timeout=timeout,
        )
        response.raise_for_status()
        payload = response.json()
        text = payload.get("text") if isinstance(payload, dict) else None
        if not isinstance(text, str) or not text.strip():
            raise ModelError("invalid_response", "Transcription vide.")
        return " ".join(text.split())
    except ModelError:
        raise
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as exc:
        raise ModelError("provider_error", "Le fournisseur de transcription est indisponible.") from exc


def synthesize_speech(
    text: str,
    *,
    voice: str | None = None,
    model: str | None = None,
    timeout: float = 60,
) -> tuple[bytes, str]:
    credentials = api_credentials()
    selected_model = model or tts_model()
    if credentials is None or selected_model is None:
        raise ModelError("not_configured", "Le modèle de synthèse vocale n'est pas configuré.")
    api_key, base_url = credentials
    try:
        response = httpx.post(
            f"{base_url}/audio/speech",
            headers=_auth_headers(api_key),
            json={
                "model": selected_model,
                "voice": voice or tts_voice(),
                "input": text,
                "response_format": "mp3",
            },
            timeout=timeout,
        )
        response.raise_for_status()
        audio = response.content
        if not audio:
            raise ModelError("invalid_response", "Audio vide.")
        content_type = getattr(response, "headers", {}).get("content-type", "audio/mpeg")
        return audio, content_type or "audio/mpeg"
    except ModelError:
        raise
    except (httpx.HTTPError, TypeError, ValueError) as exc:
        raise ModelError("provider_error", "Le fournisseur de synthèse vocale est indisponible.") from exc
