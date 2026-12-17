"""Cas MVP recentré : lettre communale fictive sur un lampadaire en panne.

Le cas ne comporte que deux versions préparées (nette / date floue), quatre
explications prouvées par une phrase de la lettre et trois actions. Aucune
date n'est inventée lorsque la version est floue.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from . import model_api


class MvpModel(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class LetterLine(MvpModel):
    key: Literal["a", "b", "c", "d"]
    text: str
    blurred: bool = False


class Explanations(MvpModel):
    fr: dict[str, str]
    ar: dict[str, str]


class Action(MvpModel):
    id: str
    fr: str
    ar: str
    ai_generated: bool = False


class Deadline(MvpModel):
    status: Literal["readable", "unreadable"]
    date: str | None = None
    fr: str | None = None
    ar: str | None = None


class MvpLetter(MvpModel):
    id: str
    version: Literal["clean", "blurred"]
    fictional: bool = True
    title: dict[str, str]
    header: tuple[str, ...]
    lines: tuple[LetterLine, ...]
    explanations: Explanations
    actions: tuple[Action, ...]
    deadline: Deadline
    notice: dict[str, str]


BASE_EXPLANATIONS_FR = {
    "a": "Votre signalement est reçu, mais il manque des informations.",
    "b": "Il faut une photo et le numéro du poteau, ou l'adresse précise.",
    "c": "Apportez-les au guichet des services techniques.",
}
BASE_EXPLANATIONS_AR = {
    "a": "تم التوصل إلى تبليغكم، لكن الملف ناقص.",
    "b": "المطلوب صورة لعمود الإنارة ورقمه المكتوب على العمود، أو العنوان الدقيق.",
    "c": "سلّموا هذه العناصر في شباك المصالح التقنية.",
}
ACTIONS = (
    Action(id="photo", fr="Prendre une photo du lampadaire", ar="التقاط صورة لعمود الإنارة"),
    Action(id="numero", fr="Noter le numéro du poteau ou l'adresse", ar="تسجيل رقم العمود أو العنوان"),
    Action(id="depot", fr="Déposer au guichet des services techniques", ar="الإيداع في شباك المصالح التقنية"),
)
TITLE = {"fr": "Lettre de la commune — éclairage public", "ar": "رسالة البلدية — الإنارة العمومية"}
HEADER = ("SPÉCIMEN FICTIF", "Commune de démonstration · Service de l'éclairage public")
NOTICE = {
    "fr": "Démonstration : courrier fictif et réponses préparées. Aucune IA n'est branchée.",
    "ar": "عرض تجريبي: رسالة وهمية وأجوبة معدّة مسبقاً. لا يوجد ذكاء اصطناعي متصل.",
}

_COMMON_LINES = (
    LetterLine(
        key="a",
        text="Objet : votre réclamation concernant un lampadaire en panne. Votre dossier est incomplet.",
    ),
    LetterLine(
        key="b",
        text="Veuillez fournir une photo du lampadaire et le numéro inscrit sur le poteau (ou l'adresse précise).",
    ),
    LetterLine(
        key="c",
        text="Déposez ces éléments au guichet des services techniques.",
    ),
)

CLEAN_LETTER = MvpLetter(
    id="eclairage-public",
    version="clean",
    title=TITLE,
    header=HEADER,
    lines=(
        *_COMMON_LINES,
        LetterLine(key="d", text="Délai : avant le 30 décembre 2026."),
    ),
    explanations=Explanations(
        fr={**BASE_EXPLANATIONS_FR, "d": "Vous avez jusqu'au 30 décembre 2026."},
        ar={**BASE_EXPLANATIONS_AR, "d": "لديكم مهلة حتى 30 دجنبر 2026."},
    ),
    actions=ACTIONS,
    deadline=Deadline(status="readable", date="2026-12-30", fr="30 décembre 2026", ar="30 دجنبر 2026"),
    notice=NOTICE,
)

BLURRED_LETTER = MvpLetter(
    id="eclairage-public",
    version="blurred",
    title=TITLE,
    header=HEADER,
    lines=(
        *_COMMON_LINES,
        LetterLine(key="d", text="Délai : avant le [date illisible].", blurred=True),
    ),
    explanations=Explanations(
        fr={
            **BASE_EXPLANATIONS_FR,
            "d": "Date illisible. Je ne la devine pas : demandez-la au guichet.",
        },
        ar={
            **BASE_EXPLANATIONS_AR,
            "d": "التاريخ غير مقروء. لن أخمّنه: اسألوا عنه في الشباك.",
        },
    ),
    actions=ACTIONS,
    deadline=Deadline(status="unreadable"),
    notice=NOTICE,
)

LETTERS = {"clean": CLEAN_LETTER, "blurred": BLURRED_LETTER}


def get_letter(version: str) -> MvpLetter | None:
    return LETTERS.get(version)


class AnalyzeRequest(MvpModel):
    text: str = Field(min_length=20, max_length=5000)


class ExplanationItem(MvpModel):
    key: str
    text_fr: str
    text_ar: str
    quote: str


class AnalyzeResponse(MvpModel):
    provider: Literal["llm"]
    explanations: tuple[ExplanationItem, ...]
    actions: tuple[Action, ...]


def _normalize_quote(value: str) -> str:
    return " ".join(value.split()).casefold()


def analyze_letter(text: str) -> AnalyzeResponse:
    """F6 : explication d'un courrier par IA, chaque citation vérifiée dans le texte."""
    model = model_api.chat_model()
    if model_api.api_credentials() is None or model is None:
        raise model_api.ModelError("not_configured", "Le modèle d'IA n'est pas configuré.")
    prompt = (
        "Tu lis une lettre administrative fictive. Explique-la à un citoyen sans rien inventer. "
        "Réponds uniquement en JSON strict avec deux clés : explanations et actions. "
        "explanations est une liste de 3 à 5 objets {key, text_fr, text_ar, quote} où quote est "
        "une citation exacte, mot pour mot, présente dans la lettre. "
        "actions est une liste de 1 à 3 objets {fr, ar} décrivant les démarches utiles. "
        "Si une information est illisible ou absente, dis-le au lieu de la deviner. "
        "Lettre : " + text
    )
    payload = model_api.chat_json(
        [
            {"role": "system", "content": "Tu réponds uniquement en JSON valide."},
            {"role": "user", "content": prompt},
        ],
        model=model,
    )
    raw_explanations = payload.get("explanations")
    raw_actions = payload.get("actions")
    if not isinstance(raw_explanations, list) or not 1 <= len(raw_explanations) <= 5:
        raise model_api.ModelError("invalid_response", "Explications IA invalides.")
    if not isinstance(raw_actions, list) or not 1 <= len(raw_actions) <= 3:
        raise model_api.ModelError("invalid_response", "Actions IA invalides.")
    normalized_text = _normalize_quote(text)
    explanations: list[ExplanationItem] = []
    for index, item in enumerate(raw_explanations):
        if not isinstance(item, dict):
            raise model_api.ModelError("invalid_response", "Explication IA invalide.")
        key = item.get("key", str(index + 1))
        text_fr = item.get("text_fr")
        text_ar = item.get("text_ar")
        quote = item.get("quote")
        if not all(isinstance(value, str) and value.strip() for value in (text_fr, text_ar, quote)):
            raise model_api.ModelError("invalid_response", "Champs d'explication manquants.")
        if len(text_fr) > 500 or len(text_ar) > 500 or len(quote) > 500:
            raise model_api.ModelError("invalid_response", "Explication trop longue.")
        if _normalize_quote(quote) not in normalized_text:
            raise model_api.ModelError("invalid_response", "Citation absente du courrier.")
        explanations.append(ExplanationItem(key=str(key), text_fr=text_fr.strip(), text_ar=text_ar.strip(), quote=quote.strip()))
    actions: list[Action] = []
    for item in raw_actions:
        if not isinstance(item, dict):
            raise model_api.ModelError("invalid_response", "Action IA invalide.")
        fr = item.get("fr")
        ar = item.get("ar")
        if not all(isinstance(value, str) and value.strip() for value in (fr, ar)):
            raise model_api.ModelError("invalid_response", "Action IA incomplète.")
        actions.append(Action(id=f"ai-{len(actions) + 1}", fr=fr.strip(), ar=ar.strip(), ai_generated=True))
    return AnalyzeResponse(provider="llm", explanations=tuple(explanations), actions=tuple(actions))
