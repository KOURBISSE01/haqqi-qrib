from datetime import UTC, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class CivicModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PlanItem(CivicModel):
    id: str
    text: dict[str, str]
    done: bool = False
    field_key: str | None = None


class Explanation(CivicModel):
    text: dict[str, str]
    basis: list[str]
    reservations: list[dict[str, str]]


class CasePlan(CivicModel):
    case_id: str
    explanation: Explanation
    checklist: list[PlanItem]
    draft: str
    draft_notice: str
    generated_at: str
    provider: Literal["deterministic", "llm"] = "deterministic"
    model: str | None = None
    fallback_reason: str | None = None


class Mediator(CivicModel):
    id: str
    name: str
    organization: str
    languages: list[str]
    zone: str
    availability: str
    skills: list[str]
    fictional: bool = True


class ShareCreate(CivicModel):
    mediator_id: str = Field(min_length=1, max_length=60)
    field_ids: list[str] = Field(min_length=1, max_length=50)


class ShareOut(CivicModel):
    id: str
    mediator_id: str
    mediator_name: str
    field_ids: list[str]
    created_at: str
    revoked_at: str | None
    share_token: str | None = None


class SharedCase(CivicModel):
    share_id: str
    case_id: str
    mediator: Mediator
    documents: list[dict]
    fields: list[dict]
    notes: list[dict]


class ReviewNoteCreate(CivicModel):
    body: str = Field(min_length=1, max_length=1000)


class ParticipantCreated(CivicModel):
    id: str
    token: str


class ProposalCreate(CivicModel):
    title: str = Field(min_length=5, max_length=120)
    body: str = Field(min_length=10, max_length=1500)
    zone: str = Field(min_length=2, max_length=80)
    consent: bool = Field(description="Confirmation explicite de publication dépersonnalisée")


class ProposalOut(CivicModel):
    id: str
    title: str
    body: str
    zone: str
    status: Literal["pending", "published", "rejected", "retracted"]
    created_at: str
    reviewed_at: str | None
    review_note: str | None
    support_count: int
    supported_by_me: bool = False
    author_token: str | None = None


class ProposalReview(CivicModel):
    decision: Literal["published", "rejected"]
    note: str = Field(default="", max_length=500)


class CommunityActionCreate(CivicModel):
    proposal_id: str
    title: str = Field(min_length=3, max_length=120)
    owner: str = Field(min_length=2, max_length=100)
    due_date: str = Field(min_length=4, max_length=30)


class CommunityActionEvent(CivicModel):
    status: Literal["planned", "in_progress", "done", "cancelled", "disputed"]
    note: str = Field(min_length=1, max_length=1000)
    evidence: str = Field(default="", max_length=500)


class CommunityActionOut(CivicModel):
    id: str
    proposal_id: str
    title: str
    owner: str
    due_date: str
    status: str
    created_at: str
    events: list[dict]


def iso_now() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")
