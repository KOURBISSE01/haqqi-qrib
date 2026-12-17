"""Fhemni : quatre réponses pour comprendre un courrier fictif.

1. Ce que le document veut dire (résumé simple).
2. Ce qu'il faut faire et avant quand (actions, échéance, preuve).
3. Ce qui manque ou reste à confirmer.
4. La prochaine étape concrète.

Les règles déterministes font foi ; l'IA ne reformule que le résumé et la
prochaine étape, avec contrôle des faits avant acceptation.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict

from . import model_api
from .ai import _introduces_unfounded_fact
from .case_models import CaseOut, FieldOut
from .i18n import t as tr
from .plan import build_plan, confirmed

class FhemniModel(BaseModel):
    model_config = ConfigDict(extra="forbid")

class ReadingAction(FhemniModel):
    text: dict[str, str]
    deadline: str | None = None
    evidence: str | None = None

class FhemniReading(FhemniModel):
    case_id: str
    document_type: dict[str, str]
    summary: dict[str, str]
    actions: list[ReadingAction]
    missing: list[dict[str, str]]
    next_step: dict[str, str]
    uncertainties: list[dict[str, str]]
    provider: Literal["deterministic", "llm"] = "deterministic"
    model: str | None = None
    fallback_reason: str | None = None

def _document_type(fields: list[FieldOut]) -> dict[str, str]:
    piece = next((f for f in fields if f.key == "piece_demandee"), None)
    if piece is not None and piece.status == "ambiguous":
        return {
            "fr": "Courrier administratif — information à confirmer",
            "ar": "رسالة إدارية — معلومة تحتاج إلى تأكيد",
            "en": tr("doc.ambiguous", "en"),
            "zgh": tr("doc.ambiguous", "zgh"),
        }
    if piece is not None and piece.status in {"found", "corrected"}:
        return {
            "fr": "Courrier administratif — demande de pièces complémentaires",
            "ar": "رسالة إدارية — طلب وثائق إضافية",
            "en": tr("doc.pieces", "en"),
            "zgh": tr("doc.pieces", "zgh"),
        }
    if piece is not None:
        return {
            "fr": "Notification de suivi — aucune pièce demandée",
            "ar": "إشعار بالتتبع — لا توجد وثيقة مطلوبة",
            "en": tr("doc.followup", "en"),
            "zgh": tr("doc.followup", "zgh"),
        }
    return {"fr": "Courrier administratif fictif", "ar": "رسالة إدارية افتراضية", "en": tr("doc.generic", "en"), "zgh": tr("doc.generic", "zgh")}

def _actions(fields: list[FieldOut], plan) -> list[ReadingAction]:
    deadline_field = confirmed(fields, "date_limite")
    deadline = deadline_field.current_value if deadline_field else None
    by_key = {field.key: field for field in fields}
    actions: list[ReadingAction] = []
    for item in plan.checklist:
        if item.field_key is None:
            continue
        field = by_key.get(item.field_key)
        actions.append(ReadingAction(
            text={
                "fr": item.text["fr"],
                "ar": item.text["ar"],
                "en": item.text.get("en", ""),
                "zgh": item.text.get("zgh", ""),
            },
            deadline=deadline if item.id == "check-deadline" else None,
            evidence=field.excerpt if field is not None else None,
        ))
    return actions

def _missing(fields: list[FieldOut]) -> list[dict[str, str]]:
    missing: list[dict[str, str]] = []
    for field in fields:
        if field.status == "ambiguous":
            values = " / ".join(field.extracted_values)
            missing.append({
                "fr": f"À confirmer — {field.label['fr']} : {values}",
                "ar": f"يجب التأكيد — {field.label['ar']} : {values}",
                "en": tr("fhemni.confirm", "en", label=field.label.get("en", field.label["fr"]), values=values),
                "zgh": tr("fhemni.confirm", "zgh", label=field.label.get("zgh", field.label["fr"]), values=values),
            })
        elif field.status == "missing":
            missing.append({
                "fr": f"Non indiqué dans le courrier — {field.label['fr']}",
                "ar": f"غير مذكور في الرسالة — {field.label['ar']}",
                "en": tr("fhemni.missing", "en", label=field.label.get("en", field.label["fr"])),
                "zgh": tr("fhemni.missing", "zgh", label=field.label.get("zgh", field.label["fr"])),
            })
    return missing

def _next_step(fields: list[FieldOut]) -> dict[str, str]:
    ambiguous = [field for field in fields if field.status == "ambiguous"]
    piece = next((f for f in fields if f.key == "piece_demandee"), None)
    if ambiguous:
        return {
            "fr": "Vérifiez l’information ambiguë sur le courrier original, puis corrigez-la avant de préparer la démarche.",
            "ar": "تحقق من المعلومة الغامضة في الرسالة الأصلية ثم صححها قبل تحضير الخطوة.",
            "en": tr("fhemni.next_ambiguous", "en"),
            "zgh": tr("fhemni.next_ambiguous", "zgh"),
        }
    if piece is not None and piece.status in {"found", "corrected"}:
        return {
            "fr": "Rassemblez la pièce demandée et présentez-la au service indiqué sur le courrier. Cette application ne fait aucun dépôt.",
            "ar": "اجمع الوثيقة المطلوبة وقدّمها للمصلحة المذكورة في الرسالة. هذا التطبيق لا يقوم بأي إيداع.",
            "en": tr("fhemni.next_piece", "en"),
            "zgh": tr("fhemni.next_piece", "zgh"),
        }
    if piece is not None:
        return {
            "fr": "Aucune pièce n’est demandée dans ce courrier. Conservez-le et vérifiez auprès du service compétent si un justificatif est nécessaire.",
            "ar": "لا توجد وثيقة مطلوبة في هذه الرسالة. احتفظ بها وتحقق لدى المصلحة المختصة إن كان هناك مستند ضروري.",
            "en": tr("fhemni.next_none", "en"),
            "zgh": tr("fhemni.next_none", "zgh"),
        }
    return {
        "fr": "Relisez le courrier original ou demandez de l’aide à un relais avant toute démarche.",
        "ar": "أعد قراءة الرسالة الأصلية أو اطلب المساعدة من وسيط قبل أي خطوة.",
        "en": tr("fhemni.next_generic", "en"),
        "zgh": tr("fhemni.next_generic", "zgh"),
    }

def build_reading(case: CaseOut) -> FhemniReading:
    plan = build_plan(case)
    fields = case.fields
    deadline = confirmed(fields, "date_limite")
    summary_fr = plan.explanation.text["fr"]
    summary_ar = plan.explanation.text["ar"]
    summary_en = plan.explanation.text.get("en", summary_fr)
    summary_zgh = plan.explanation.text.get("zgh", summary_fr)
    if deadline is not None and deadline.current_value not in summary_fr:
        summary_fr = f"{summary_fr} Échéance indiquée : {deadline.current_value}."
        summary_en = f"{summary_en} Deadline stated: {deadline.current_value}."
        summary_zgh = f"{summary_zgh} ⴰⵣⵣⴰⵢ ⵉⵜⵜⵓⵙⵎⴰⵍⵏ: {deadline.current_value}."
    uncertainties = [
        {**item}
        for item in plan.explanation.reservations
    ]
    if deadline is None:
        uncertainties.append({
            "fr": "Aucune date limite lisible : elle n’est pas devinée, demandez-la au service.",
            "ar": "لا يوجد أجل مقروء: لا نخمّنه، اسأل عنه في المصلحة.",
            "en": tr("fhemni.deadline_missing", "en"),
            "zgh": tr("fhemni.deadline_missing", "zgh"),
        })
    return FhemniReading(
        case_id=case.id,
        document_type=_document_type(fields),
        summary={"fr": summary_fr, "ar": summary_ar, "en": summary_en, "zgh": summary_zgh},
        actions=_actions(fields, plan),
        missing=_missing(fields),
        next_step=_next_step(fields),
        uncertainties=uncertainties,
    )

FORBIDDEN = (
    "vous êtes éligible",
    "votre droit est confirmé",
    "diagnostic",
    "dépôt effectué",
    "transmis à l’administration",
    "transmis à l'administration",
)

def enrich_reading(reading: FhemniReading, case: CaseOut) -> FhemniReading:
    model = model_api.chat_model()
    if model_api.api_credentials() is None or model is None:
        return reading
    plan = build_plan(case)
    facts = [*plan.explanation.text["fr"].split(". "), *(a.text["fr"] for a in reading.actions)]
    prompt = (
        "Tu expliques un courrier administratif fictif à un citoyen. "
        "N'invente aucune date, référence ou montant. Ne promets aucun droit, aucun dépôt. "
        "Réponds en JSON strict avec les clés summary_fr, summary_ar, next_step_fr, next_step_ar : "
        "une ou deux phrases simples chacune. Faits confirmés : "
        + " | ".join(facts)
        + " Prochaine étape de référence : " + reading.next_step["fr"]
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
        return reading.model_copy(update={"model": model, "fallback_reason": reason})
    values = [payload.get(key) for key in ("summary_fr", "summary_ar", "next_step_fr", "next_step_ar")]
    if any(not isinstance(value, str) or not value.strip() or len(value) > 900 for value in values):
        return reading.model_copy(update={"model": model, "fallback_reason": "invalid_output"})
    summary_fr, summary_ar, next_fr, next_ar = (value.strip() for value in values)
    combined = f"{summary_fr} {next_fr}".casefold()
    if any(term in combined for term in FORBIDDEN) or _introduces_unfounded_fact(plan, f"{summary_fr} {next_fr}"):
        return reading.model_copy(update={"model": model, "fallback_reason": "invalid_output"})
    return reading.model_copy(update={
        "summary": {"fr": summary_fr, "ar": summary_ar},
        "next_step": {"fr": next_fr, "ar": next_ar},
        "provider": "llm",
        "model": model,
        "fallback_reason": None,
    })
