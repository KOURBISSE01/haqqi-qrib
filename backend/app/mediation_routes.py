import json
import os
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Response

from .case_routes import get_store, require_case
from .case_store import CaseStore
from .civic_models import (
    CasePlan,
    Mediator,
    ReviewNoteCreate,
    ShareCreate,
    ShareOut,
    SharedCase,
)
from .civic_store import CivicStore
from .mediators import MEDIATORS, MEDIATORS_BY_ID
from .ai import enrich_plan
from .plan import build_plan

router = APIRouter(tags=["plan et médiation"])


def get_civic_store() -> CivicStore:
    db_path = os.environ.get("HAQQI_DB_PATH", str(Path(__file__).parent / "data" / "haqqi.sqlite3"))
    return CivicStore(db_path)


@router.get("/cases/{case_id}/plan", response_model=CasePlan)
def get_plan(
    store: CaseStore = Depends(require_case),
    case_id: str = "",
) -> CasePlan:
    case = store.get_case(case_id)
    if case is None:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    result = enrich_plan(build_plan(case))
    return result.plan.model_copy(update={
        "provider": result.provider,
        "model": result.model,
        "fallback_reason": result.fallback_reason,
    })


@router.get("/mediators", response_model=list[Mediator])
def list_mediators() -> list[Mediator]:
    return list(MEDIATORS)


@router.post("/cases/{case_id}/shares", response_model=ShareOut, status_code=201)
def create_share(
    payload: ShareCreate,
    store: CaseStore = Depends(require_case),
    civic: CivicStore = Depends(get_civic_store),
    case_id: str = "",
) -> ShareOut:
    mediator = MEDIATORS_BY_ID.get(payload.mediator_id)
    if mediator is None:
        raise HTTPException(status_code=404, detail="Relais introuvable")
    case = store.get_case(case_id)
    if case is None:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    valid_ids = {field.id for field in case.fields}
    if not set(payload.field_ids) <= valid_ids:
        raise HTTPException(status_code=422, detail="Champ non présent dans le dossier")
    share = civic.create_share(case_id, mediator.id, payload.field_ids)
    return share.model_copy(update={"mediator_name": mediator.name})


@router.get("/cases/{case_id}/shares", response_model=list[ShareOut])
def list_shares(
    civic: CivicStore = Depends(get_civic_store),
    case_id: str = "",
    store: CaseStore = Depends(require_case),
) -> list[ShareOut]:
    result = []
    for row in civic.list_shares(case_id):
        mediator = MEDIATORS_BY_ID.get(row["mediator_id"])
        result.append(ShareOut(
            id=row["id"], mediator_id=row["mediator_id"],
            mediator_name=mediator.name if mediator else row["mediator_id"],
            field_ids=json.loads(row["field_ids_json"]),
            created_at=row["created_at"], revoked_at=row["revoked_at"],
        ))
    return result


@router.delete("/cases/{case_id}/shares/{share_id}", status_code=204)
def revoke_share(
    share_id: str,
    civic: CivicStore = Depends(get_civic_store),
    store: CaseStore = Depends(require_case),
    case_id: str = "",
) -> Response:
    if not civic.revoke_share(case_id, share_id):
        raise HTTPException(status_code=404, detail="Partage introuvable")
    return Response(status_code=204)


def require_share(
    share_id: str,
    x_share_token: Annotated[str | None, Header(alias="X-Share-Token")] = None,
    civic: CivicStore = Depends(get_civic_store),
) -> tuple[CivicStore, dict]:
    row = civic.authorize_share(share_id, x_share_token)
    if row is None:
        raise HTTPException(status_code=404, detail="Partage introuvable ou révoqué")
    return civic, dict(row)


@router.get("/shares/{share_id}", response_model=SharedCase)
def read_share(
    share_id: str,
    access: tuple[CivicStore, dict] = Depends(require_share),
    store: CaseStore = Depends(get_store),
) -> SharedCase:
    civic, row = access
    case = store.get_case(row["case_id"])
    mediator = MEDIATORS_BY_ID.get(row["mediator_id"])
    if case is None or mediator is None:
        raise HTTPException(status_code=404, detail="Partage introuvable")
    allowed = set(json.loads(row["field_ids_json"]))
    return SharedCase(
        share_id=share_id, case_id=case.id, mediator=mediator,
        documents=[document.model_dump() for document in case.documents],
        fields=[field.model_dump() for field in case.fields if field.id in allowed],
        notes=civic.list_notes(share_id),
    )


@router.post("/shares/{share_id}/notes", status_code=201)
def add_review_note(
    payload: ReviewNoteCreate,
    access: tuple[CivicStore, dict] = Depends(require_share),
    share_id: str = "",
) -> dict:
    civic, _ = access
    body = " ".join(payload.body.split())
    if not body:
        raise HTTPException(status_code=422, detail="Note vide")
    civic.add_note(share_id, body)
    return {"ok": True}
