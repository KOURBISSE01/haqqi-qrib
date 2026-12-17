import json
from pathlib import Path
from typing import Annotated, Literal
import unicodedata

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import TypeAdapter

from .case_routes import router as case_router
from .civic_routes import router as civic_router
from .fhemni_routes import router as fhemni_router
from .mediation_routes import router as mediation_router
from .model_routes import router as model_router
from .models import Service
from .mvp_routes import router as mvp_router
from .voice_routes import router as voice_router


def normalize(text: str) -> str:
    return "".join(
        character
        for character in unicodedata.normalize("NFKD", text.casefold())
        if not unicodedata.combining(character)
    )


catalog_path = Path(__file__).parent / "data" / "services.json"
catalog = TypeAdapter(tuple[Service, ...]).validate_python(
    json.loads(catalog_path.read_text(encoding="utf-8"))
)
services_by_id = {service.id: service for service in catalog}
if len(services_by_id) != len(catalog):
    raise ValueError("Identifiants de services dupliqués")
for service in catalog:
    source_ids = {source.id for source in service.sources}
    if len(source_ids) != len(service.sources) or any(
        step.source_id not in source_ids for step in service.steps
    ):
        raise ValueError(f"Provenance incohérente : {service.id}")

# Index construit une fois : aucune lecture disque ni normalisation répétée des fiches.
search_index = {
    service.id: normalize(" ".join([
        service.title.fr, service.title.ar, service.summary.fr, service.summary.ar,
        service.institution, *service.keywords,
    ]))
    for service in catalog
}

app = FastAPI(title="Haqqi Qrib — catalogue public", version="0.5.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://haqqi-qrib-app.web.app",
        "https://haqqi-qrib-app.firebaseapp.com",
        "http://127.0.0.1:5173",
        "http://localhost:5173",
        "http://127.0.0.1:4173",
        "http://localhost:4173",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(case_router)
app.include_router(fhemni_router)
app.include_router(mediation_router)
app.include_router(civic_router)
app.include_router(voice_router)
app.include_router(model_router)
app.include_router(mvp_router)


@app.get("/services", response_model=list[Service])
def list_services(
    q: Annotated[str, Query(max_length=120)] = "",
    category: Literal[
        "identite", "sante", "social", "reclamation", "transport", "travail"
    ] | None = None,
) -> list[Service]:
    terms = normalize(q.strip()).split()
    return [
        service for service in catalog
        if (category is None or service.category == category)
        and all(term in search_index[service.id] for term in terms)
    ]


@app.get("/services/{service_id}", response_model=Service)
def get_service(service_id: str) -> Service:
    service = services_by_id.get(service_id)
    if service is None:
        raise HTTPException(status_code=404, detail="Service introuvable")
    return service
