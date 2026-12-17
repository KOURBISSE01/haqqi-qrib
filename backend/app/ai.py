from dataclasses import dataclass
import re
from typing import Literal

from . import model_api
from .civic_models import CasePlan


@dataclass(frozen=True)
class AIResult:
    plan: CasePlan
    provider: Literal["deterministic", "llm"]
    model: str | None = None
    fallback_reason: str | None = None


def _normalize_spaces(value: str) -> str:
    return " ".join(value.replace("\u202f", " ").replace("\u00a0", " ").split()).casefold()


def _facts(base: CasePlan) -> list[str]:
    """Tous les faits confirmés : checklist et explication déterministe.

    L'explication déterministe contient la date du courrier, absente de la
    checklist ; l'omettre ferait rejeter une reformulation correcte du LLM.
    """
    checklist = [
        item.text["fr"]
        for item in base.checklist
        if item.field_key is not None
    ]
    return [*checklist, base.explanation.text["fr"]]


def _confirmed_values(base: CasePlan) -> list[str]:
    values: list[str] = []
    for item in base.checklist:
        text = item.text["fr"]
        match = re.search(r":\s*(.+?)\.?$", text)
        if match and match.group(1).strip():
            values.append(match.group(1).strip())
    return values


def _introduces_unfounded_fact(base: CasePlan, explanation: str) -> bool:
    facts = _normalize_spaces(" ".join(_facts(base)))
    normalized = _normalize_spaces(explanation)
    for pattern in (
        r"\bdos-\d{4}-\d+\b",
        r"\b\d{1,2}\s+(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\s+\d{4}\b",
    ):
        for token in re.findall(pattern, normalized):
            if _normalize_spaces(token) not in facts:
                return True
    return False


def _apply_llm_output(base: CasePlan, payload: dict) -> CasePlan | None:
    explanation_fr = payload.get("explanation_fr")
    explanation_ar = payload.get("explanation_ar")
    if not isinstance(explanation_fr, str) or not explanation_fr.strip():
        return None
    if not isinstance(explanation_ar, str) or not explanation_ar.strip():
        return None
    if len(explanation_fr) > 1200 or len(explanation_ar) > 1200:
        return None

    combined = explanation_fr.casefold()
    forbidden = (
        "vous êtes éligible",
        "votre droit est confirmé",
        "diagnostic",
        "dépôt effectué",
        "transmis à l’administration",
        "transmis à l'administration",
    )
    if any(term in combined for term in forbidden):
        return None
    if _introduces_unfounded_fact(base, explanation_fr):
        return None
    return base.model_copy(update={
        "explanation": base.explanation.model_copy(update={
            "text": {"fr": explanation_fr.strip(), "ar": explanation_ar.strip()},
        })
    })


def enrich_plan(base: CasePlan) -> AIResult:
    model = model_api.chat_model()
    if model_api.api_credentials() is None or model is None:
        return AIResult(plan=base, provider="deterministic")
    prompt = (
        "Tu reformules une explication administrative pour un citoyen. "
        "Ne donne aucun conseil juridique, médical ou fiscal. Ne promets aucun droit, "
        "aucun dépôt et aucune réponse administrative. Utilise uniquement les faits fournis. "
        "Réponds en JSON strict avec les clés explanation_fr et explanation_ar, "
        "chacune une ou deux phrases simples. Faits confirmés : "
        + " | ".join(_facts(base))
        + " Réserves : "
        + " | ".join(item.get("fr", "") for item in base.explanation.reservations)
    )
    try:
        payload = model_api.chat_json(
            [
                {"role": "system", "content": "Tu réponds uniquement en JSON valide."},
                {"role": "user", "content": prompt},
            ],
            model=model,
        )
    except model_api.ModelError as exc:
        reason = "provider_error" if exc.code == "provider_error" else "invalid_output"
        return AIResult(plan=base, provider="deterministic", model=model, fallback_reason=reason)
    enriched = _apply_llm_output(base, payload)
    if enriched is None:
        return AIResult(plan=base, provider="deterministic", model=model, fallback_reason="invalid_output")
    return AIResult(plan=enriched, provider="llm", model=model)
