from datetime import UTC, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class CaseModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SampleInfo(CaseModel):
    id: str
    title: str
    description: str
    filename: str
    title_ar: str | None = None
    description_ar: str | None = None


class SampleImport(CaseModel):
    sample_id: str = Field(min_length=1, max_length=50)


class CaseCreated(CaseModel):
    id: str
    access_token: str


class DocumentOut(CaseModel):
    id: str
    filename: str
    page_count: int
    created_at: str
    extraction: Literal["text", "ocr", "mixed"] = "text"
    ocr_pages: list[int] = Field(default_factory=list)
    ocr_engine: Literal["api", "local"] | None = None


class FieldOut(CaseModel):
    id: str
    document_id: str
    key: str
    label: dict[str, str]
    extracted_values: list[str]
    current_value: str | None
    status: Literal["found", "ambiguous", "missing", "corrected"]
    page: int | None
    excerpt: str | None
    corrected_at: str | None
    source: Literal["text", "ocr"] = "text"


class CaseOut(CaseModel):
    id: str
    created_at: str
    documents: list[DocumentOut]
    fields: list[FieldOut]


class FieldCorrection(CaseModel):
    value: str = Field(min_length=1, max_length=300)

class DraftOut(CaseModel):
    case_id: str
    text: str | None
    revision: int
    updated_at: str | None

class DraftUpdate(CaseModel):
    text: str = Field(max_length=20000)
    base_revision: int = Field(ge=0)


def now_iso() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")
