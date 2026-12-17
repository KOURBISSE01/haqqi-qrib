from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile

from . import model_api
from .voice import VoiceRequest, VoiceResponse, interpret_voice

router = APIRouter(prefix="/voice", tags=["voix darija"])

MAX_AUDIO_BYTES = 10 * 1024 * 1024


@router.post("/interpret", response_model=VoiceResponse)
def interpret(payload: VoiceRequest) -> VoiceResponse:
    transcript = " ".join(payload.transcript.split())
    if not transcript:
        raise HTTPException(status_code=422, detail="Transcription vide")
    return interpret_voice(transcript)


@router.post("/transcribe", response_model=VoiceResponse)
async def transcribe(
    audio: UploadFile = File(...),
    language: str | None = Form(default=None),
) -> VoiceResponse:
    """Transcription audio par API (Whisper-compatible), puis interprétation."""
    if not model_api.capabilities()["stt"]["configured"]:
        raise HTTPException(status_code=503, detail="transcription_not_configured")
    data = await audio.read(MAX_AUDIO_BYTES + 1)
    await audio.close()
    if not data:
        raise HTTPException(status_code=422, detail="Audio vide")
    if len(data) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Audio trop volumineux (10 Mo maximum)")
    filename = (audio.filename or "audio.webm").split("/")[-1][:80]
    try:
        transcript = model_api.transcribe_audio(data, filename, language=language)
    except model_api.ModelError as exc:
        status = 503 if exc.code == "not_configured" else 502
        raise HTTPException(status_code=status, detail=f"stt_{exc.code}") from exc
    return interpret_voice(transcript)


@router.post("/speak")
def speak(payload: VoiceRequest) -> Response:
    """Synthèse vocale par API. Le navigateur se replie sur speechSynthesis si indisponible."""
    text = " ".join(payload.transcript.split())
    if not text:
        raise HTTPException(status_code=422, detail="Texte vide")
    if len(text) > 3000:
        raise HTTPException(status_code=422, detail="Texte trop long pour la synthèse (3000 caractères maximum)")
    if not model_api.capabilities()["tts"]["configured"]:
        raise HTTPException(status_code=503, detail="tts_not_configured")
    try:
        audio, content_type = model_api.synthesize_speech(text)
    except model_api.ModelError as exc:
        status = 503 if exc.code == "not_configured" else 502
        raise HTTPException(status_code=status, detail=f"tts_{exc.code}") from exc
    return Response(content=audio, media_type=content_type, headers={"Cache-Control": "no-store"})
