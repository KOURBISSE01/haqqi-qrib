from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, HttpUrl


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class LocalizedText(StrictModel):
    fr: str
    ar: str
    en: str | None = None
    zgh: str | None = None


class Source(StrictModel):
    id: str
    title: str
    url: HttpUrl
    checked_on: date
    excerpt: str


class Step(StrictModel):
    text: LocalizedText
    source_id: str


class Service(StrictModel):
    id: str
    version: str
    category: Literal[
        "identite", "sante", "social", "reclamation", "transport", "travail"
    ]
    institution: str
    title: LocalizedText
    summary: LocalizedText
    keywords: tuple[str, ...]
    steps: tuple[Step, ...]
    limits: LocalizedText
    sources: tuple[Source, ...]
