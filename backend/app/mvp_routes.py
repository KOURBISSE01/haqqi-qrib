from fastapi import APIRouter, HTTPException

from . import model_api
from .mvp import AnalyzeRequest, AnalyzeResponse, MvpLetter, analyze_letter, get_letter

router = APIRouter(prefix="/mvp", tags=["MVP éclairage public"])


@router.get("/letters/{version}", response_model=MvpLetter)
def read_letter(version: str) -> MvpLetter:
    letter = get_letter(version)
    if letter is None:
        raise HTTPException(status_code=404, detail="Version de lettre introuvable")
    return letter


@router.post("/analyze", response_model=AnalyzeResponse)
def analyze(payload: AnalyzeRequest) -> AnalyzeResponse:
    try:
        return analyze_letter(payload.text)
    except model_api.ModelError as exc:
        status = 503 if exc.code == "not_configured" else 422 if exc.code == "invalid_response" else 502
        raise HTTPException(status_code=status, detail=exc.code) from exc
