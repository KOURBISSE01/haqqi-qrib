from fastapi import APIRouter

from . import model_api

router = APIRouter(prefix="/models", tags=["modèles IA"])


@router.get("/status")
def model_status() -> dict:
    """Capacités configurées côté serveur, sans exposer aucune clé."""
    return model_api.capabilities()
