import os
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Response

from .civic_models import (
    CommunityActionCreate,
    CommunityActionEvent,
    CommunityActionOut,
    ParticipantCreated,
    ProposalCreate,
    ProposalOut,
    ProposalReview,
)
from .civic_store import CivicStore

router = APIRouter(tags=["participation de quartier"])

PUBLIC_STATUSES = {"planned", "in_progress", "done", "cancelled", "disputed"}
FORBIDDEN_PUBLIC_WORDS = ("mot de passe", "numéro de cin", "numero de cin", "carte nationale", "téléphone", "email", "adresse exacte", "ordonnance")


def get_civic_store() -> CivicStore:
    db_path = os.environ.get("HAQQI_DB_PATH", str(Path(__file__).parent / "data" / "haqqi.sqlite3"))
    return CivicStore(db_path)


def require_participant(
    x_participant_id: Annotated[str | None, Header(alias="X-Participant-Id")] = None,
    x_participant_token: Annotated[str | None, Header(alias="X-Participant-Token")] = None,
    civic: CivicStore = Depends(get_civic_store),
) -> str:
    if not x_participant_id or not civic.authorize_participant(x_participant_id, x_participant_token):
        raise HTTPException(status_code=404, detail="Participant introuvable")
    return x_participant_id


def require_moderator(
    x_moderator_token: Annotated[str | None, Header(alias="X-Moderator-Token")] = None,
) -> None:
    expected = os.environ.get("HAQQI_MODERATOR_TOKEN", "demo-moderator")
    if x_moderator_token != expected:
        raise HTTPException(status_code=403, detail="Modération réservée à l’équipe de démonstration")


@router.post("/participants", response_model=ParticipantCreated, status_code=201)
def create_participant(civic: CivicStore = Depends(get_civic_store)) -> ParticipantCreated:
    participant_id, token = civic.create_participant()
    return ParticipantCreated(id=participant_id, token=token)


@router.get("/proposals", response_model=list[ProposalOut])
def list_proposals(
    include_pending: bool = False,
    viewer: Annotated[str | None, Header(alias="X-Participant-Id")] = None,
    civic: CivicStore = Depends(get_civic_store),
) -> list[ProposalOut]:
    return civic.list_proposals(include_pending=include_pending, viewer=viewer)


@router.post("/proposals", response_model=ProposalOut, status_code=201)
def create_proposal(
    payload: ProposalCreate,
    participant_id: str = Depends(require_participant),
    civic: CivicStore = Depends(get_civic_store),
) -> ProposalOut:
    if not payload.consent:
        raise HTTPException(status_code=422, detail="Le consentement de publication est requis.")
    combined = f"{payload.title} {payload.body}".casefold()
    if any(word in combined for word in FORBIDDEN_PUBLIC_WORDS):
        raise HTTPException(
            status_code=422,
            detail="Retirez les coordonnées ou données personnelles avant de proposer ce texte.",
        )
    proposal = civic.create_proposal(participant_id, payload.title.strip(), payload.body.strip(), payload.zone.strip())
    return proposal


@router.put("/proposals/{proposal_id}/support")
def support_proposal(
    proposal_id: str,
    participant_id: str = Depends(require_participant),
    civic: CivicStore = Depends(get_civic_store),
) -> dict:
    if not civic.support(proposal_id, participant_id):
        raise HTTPException(status_code=404, detail="Proposition publiée introuvable")
    proposal = civic._get_proposal(proposal_id, participant_id)
    return {"support_count": proposal.support_count if proposal else 0, "supported_by_me": True}


@router.delete("/proposals/{proposal_id}/support")
def unsupport_proposal(
    proposal_id: str,
    participant_id: str = Depends(require_participant),
    civic: CivicStore = Depends(get_civic_store),
) -> dict:
    civic.unsupport(proposal_id, participant_id)
    proposal = civic._get_proposal(proposal_id, participant_id)
    return {"support_count": proposal.support_count if proposal else 0, "supported_by_me": False}


@router.delete("/proposals/{proposal_id}", status_code=204)
def retract_proposal(
    proposal_id: str,
    participant_id: str = Depends(require_participant),
    civic: CivicStore = Depends(get_civic_store),
) -> Response:
    if not civic.retract_proposal(proposal_id, participant_id):
        raise HTTPException(status_code=404, detail="Proposition introuvable")
    return Response(status_code=204)


@router.post("/proposals/{proposal_id}/review", response_model=ProposalOut)
def review_proposal(
    proposal_id: str,
    payload: ProposalReview,
    _: None = Depends(require_moderator),
    civic: CivicStore = Depends(get_civic_store),
) -> ProposalOut:
    updated = civic.review_proposal(proposal_id, payload.decision, payload.note.strip())
    if updated is None:
        raise HTTPException(status_code=404, detail="Proposition en attente introuvable")
    return updated


@router.post("/proposals/{proposal_id}/actions", response_model=CommunityActionOut, status_code=201)
def create_action(
    proposal_id: str,
    payload: CommunityActionCreate,
    _: None = Depends(require_moderator),
    civic: CivicStore = Depends(get_civic_store),
) -> CommunityActionOut:
    proposal = civic._get_proposal(proposal_id)
    if proposal is None or proposal.status != "published":
        raise HTTPException(status_code=404, detail="Proposition publiée introuvable")
    return civic.create_action(proposal_id, payload.title.strip(), payload.owner.strip(), payload.due_date.strip())


@router.get("/proposals/{proposal_id}/actions", response_model=list[CommunityActionOut])
def list_actions(
    proposal_id: str,
    civic: CivicStore = Depends(get_civic_store),
) -> list[CommunityActionOut]:
    return civic.list_actions(proposal_id)


@router.post("/actions/{action_id}/events", response_model=CommunityActionOut)
def add_action_event(
    action_id: str,
    payload: CommunityActionEvent,
    _: None = Depends(require_moderator),
    civic: CivicStore = Depends(get_civic_store),
) -> CommunityActionOut:
    if payload.status not in PUBLIC_STATUSES:
        raise HTTPException(status_code=422, detail="Statut inconnu")
    if payload.status in {"done", "disputed"} and not payload.evidence.strip():
        raise HTTPException(status_code=422, detail="Un justificatif fictif est requis pour ce statut.")
    updated = civic.add_action_event(action_id, payload.status, payload.note.strip(), payload.evidence.strip())
    if updated is None:
        raise HTTPException(status_code=404, detail="Action introuvable")
    return updated
