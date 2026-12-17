import re
import unicodedata
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from .i18n import t as tr


class VoiceModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class VoiceRequest(VoiceModel):
    transcript: str = Field(min_length=1, max_length=500)


class VoiceResponse(VoiceModel):
    transcript: str
    normalized: str
    intent: Literal["find_service", "read_aloud", "greeting", "unknown"]
    service_id: str | None = None
    query: str | None = None
    category: str | None = None
    confidence: float
    language_detected: Literal["ar", "darija", "fr", "en", "zgh", "mixed"]
    response: dict[str, str]


SERVICE_PATTERNS: dict[str, tuple[str, list[tuple[str, int]]]] = {
    "rnp-inscription": (
        "identite",
        [
            ("rnp", 4),
            ("registre national", 4),
            ("السجل الوطني", 4),
            ("السجل الوطني للسكان", 5),
            ("nsejjel", 3),
            ("nsejel", 3),
            ("نسجل", 3),
            ("تسجيل", 2),
            ("inscription", 2),
            ("inscrire", 2),
            ("carte nationale", 2),
        ],
    ),
    "amo-tadamon": (
        "sante",
        [
            ("amo", 4),
            ("tadamon", 4),
            ("تضامن", 4),
            ("التأمين", 3),
            ("التغطية", 3),
            ("couverture sante", 4),
            ("assurance maladie", 4),
            ("ta2min", 3),
            ("taamine", 3),
            ("صحه", 2),
        ],
    ),
    "cnss-reclamation": (
        "reclamation",
        [
            ("chikaya", 1),
            ("chikayat", 4),
            ("شكاية", 1),
            ("شكايات", 4),
            ("reclamation", 1),
            ("plainte", 1),
            ("cnss", 4),
            ("الصندوق الوطني للضمان الاجتماعي", 5),
            ("droit", 1),
            ("prestation", 1),
        ],
    ),
    "asd-demande": (
        "social",
        [
            ("aide sociale", 4),
            ("aides sociales", 4),
            ("asd", 4),
            ("anss", 3),
            ("الدعم الاجتماعي", 4),
            ("دعم اجتماعي", 4),
        ],
    ),
    "rsu-inscription": (
        "social",
        [
            ("rsu", 4),
            ("registre social", 4),
            ("السجل الاجتماعي", 4),
            ("idcs", 3),
        ],
    ),
    "chikaya-national": (
        "reclamation",
        [
            ("chikaya", 3),
            ("portail national", 4),
            ("reclamation", 2),
            ("شكاية", 3),
            ("بوابة الشكايات", 4),
        ],
    ),
    "permis-conduire": (
        "transport",
        [
            ("permis", 4),
            ("رخصة السياقة", 4),
            ("رخصة", 2),
            ("auto ecole", 3),
            ("narsa", 3),
        ],
    ),
    "cnss-salarie": (
        "travail",
        [
            ("immatriculation", 3),
            ("employeur", 3),
            ("macnss", 3),
            ("ترقيم", 3),
            ("المشغل", 3),
        ],
    ),
    "amo-salarie": (
        "sante",
        [
            ("amo salarie", 5),
            ("salarie", 2),
            ("54 jours", 4),
            ("الأجراء", 3),
            ("التأمين الإجباري", 3),
        ],
    ),
}

READ_ALOUD_PHRASES = (
    "qra liya",
    "9ra liya",
    "اقرا لي",
    "اقرأ لي",
    "قرا لي",
    "read aloud",
    "read it",
    "lis a voix haute",
)
GREETING_PHRASES = (
    "salam",
    "salamo",
    "سلام",
    "bonjour",
    "labas",
    "comment ca va",
    "hello",
    "good morning",
    "good afternoon",
    "azul",
)
DARIJA_MARKERS = (
    "bghit",
    "bghina",
    "chno",
    "kifach",
    "chhal",
    "3afak",
    "afak",
    "ndir",
    "nsejjel",
    "nsejel",
    "ma3ndich",
    "3ndi",
    "wach",
    "fin",
    "daba",
    "mrehba",
    "safi",
)


def normalize_text(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text.casefold())
    without_latin_accents = "".join(
        char for char in decomposed if not unicodedata.combining(char)
    )
    without_arabic_marks = re.sub(r"[\u064b-\u0652\u0670\u0640]", "", without_latin_accents)
    unified = (
        without_arabic_marks
        .replace("أ", "ا")
        .replace("إ", "ا")
        .replace("آ", "ا")
        .replace("ى", "ي")
        .replace("ة", "ه")
    )
    cleaned = re.sub(r"[^\w\s\u0600-\u06ff]", " ", unified)
    return " ".join(cleaned.split())


TIFINAGH_RANGE = r"[\u2d30-\u2d7f]"
ENGLISH_MARKERS = (
    "i want", "i need", "how do i", "how can i", "where can i", "i would like",
    "my registration", "the registration", "driving licence", "driving license",
    "social assistance", "social housing", "birth certificate", "identity card",
    "complaint", "water", "electricity",
)


def detect_language(normalized: str, original: str) -> Literal["ar", "darija", "fr", "en", "zgh", "mixed"]:
    has_arabic = bool(re.search(r"[\u0600-\u06ff]", original))
    has_tifinagh = bool(re.search(TIFINAGH_RANGE, original))
    has_latin = bool(re.search(r"[a-z]", normalized))
    if has_arabic and (has_latin or has_tifinagh):
        return "mixed"
    if has_arabic:
        return "ar"
    if has_tifinagh:
        return "zgh"
    if any(marker in normalized for marker in ENGLISH_MARKERS):
        return "en"
    if any(marker in normalized for marker in DARIJA_MARKERS) or re.search(r"\d", normalized):
        return "darija"
    return "fr"


EN_PATTERNS: dict[str, list[tuple[str, int]]] = {
    "rnp-inscription": [("rnp", 4), ("national register", 4), ("registration", 2), ("register", 2)],
    "amo-tadamon": [("amo", 4), ("tadamon", 4), ("health cover", 3), ("health insurance", 4)],
    "cnss-reclamation": [("complaint", 2), ("cnss", 4), ("claim", 2)],
    "asd-demande": [("social assistance", 4), ("asd", 4), ("anss", 3)],
    "rsu-inscription": [("rsu", 4), ("social register", 4), ("unified social", 4)],
    "chikaya-national": [("chikaya", 4), ("national complaint", 4), ("complaints portal", 4)],
    "permis-conduire": [("driving licence", 4), ("driving license", 4), ("licence", 2), ("license", 2)],
    "cnss-salarie": [("cnss", 3), ("employee", 2), ("salaried", 2)],
    "amo-salarie": [("amo", 4), ("employee", 2), ("salaried", 2)],
    "cnie-demande": [("identity card", 4), ("cnie", 4), ("national id", 3)],
    "extrait-naissance": [("birth certificate", 4), ("birth extract", 4)],
    "logement-social": [("social housing", 4), ("housing", 2)],
    "cnss-tar": [("tar", 3), ("self-employed", 3), ("independent worker", 3)],
    "eau-electricite": [("water", 2), ("electricity", 2), ("connection", 1)],
}

for _sid, _patterns in EN_PATTERNS.items():
    if _sid in SERVICE_PATTERNS:
        SERVICE_PATTERNS[_sid][1].extend(_patterns)


def _score_service(normalized: str) -> tuple[str | None, int]:
    best_id: str | None = None
    best_score = 0
    for service_id, (_, patterns) in SERVICE_PATTERNS.items():
        score = sum(weight for phrase, weight in patterns if phrase in normalized)
        if score > best_score:
            best_id = service_id
            best_score = score
    return best_id, best_score


def interpret_voice(transcript: str) -> VoiceResponse:
    normalized = normalize_text(transcript)
    language = detect_language(normalized, transcript)
    service_id, score = _score_service(normalized)
    confidence = round(min(1.0, score / 4), 2) if score else 0.0

    if any(phrase in normalized for phrase in READ_ALOUD_PHRASES):
        return VoiceResponse(
            transcript=transcript,
            normalized=normalized,
            intent="read_aloud",
            confidence=0.9,
            language_detected=language,
            response={
                "fr": "Je peux lire à voix haute l’explication affichée. Utilisez le bouton « Écouter » sur la fiche ou le plan.",
                "ar": "يمكنني قراءة الشرح المعروض بصوت عالٍ. استعمل زر «استمع» في الصفحة أو الخطة.",
                "en": tr("voice.read_aloud", "en"),
                "zgh": tr("voice.read_aloud", "zgh"),
            },
        )

    if service_id is not None and score >= 2:
        category = SERVICE_PATTERNS[service_id][0]
        titles = {
            "rnp-inscription": {
                "fr": "Je comprends : vous voulez préparer l’inscription au RNP. J’ouvre la fiche correspondante.",
                "ar": "فهمت أنك تريد الاستعداد للتسجيل في السجل الوطني للسكان. سأفتح الصفحة المناسبة.",
                "en": tr("voice.rnp", "en"),
                "zgh": tr("voice.rnp", "zgh"),
            },
            "amo-tadamon": {
                "fr": "Je comprends : votre question concerne AMO Tadamon. J’ouvre la fiche correspondante, sans confirmer aucun droit.",
                "ar": "فهمت أن سؤالك يتعلق بأمو تضامن. سأفتح الصفحة المناسبة دون تأكيد أي حق.",
                "en": tr("voice.amo", "en"),
                "zgh": tr("voice.amo", "zgh"),
            },
            "cnss-reclamation": {
                "fr": "Je comprends : vous cherchez le canal de réclamation CNSS. J’ouvre la fiche correspondante, sans déposer de demande.",
                "ar": "فهمت أنك تبحث عن قناة تقديم شكاية لدى الصندوق الوطني للضمان الاجتماعي. سأفتح الصفحة المناسبة دون إيداع أي طلب.",
                "en": tr("voice.cnss_reclamation", "en"),
                "zgh": tr("voice.cnss_reclamation", "zgh"),
            },
            "asd-demande": {
                "fr": "Je comprends : votre question concerne l’aide sociale directe. J’ouvre la fiche correspondante, sans vérifier votre éligibilité.",
                "ar": "فهمت أن سؤالك يتعلق بالدعم الاجتماعي المباشر. سأفتح الصفحة المناسبة دون التحقق من أهليتك.",
                "en": tr("voice.asd", "en"),
                "zgh": tr("voice.asd", "zgh"),
            },
            "rsu-inscription": {
                "fr": "Je comprends : vous parlez du registre social unifié. J’ouvre la fiche correspondante.",
                "ar": "فهمت أن سؤالك يتعلق بالسجل الاجتماعي الموحد. سأفتح الصفحة المناسبة.",
                "en": tr("voice.rsu", "en"),
                "zgh": tr("voice.rsu", "zgh"),
            },
            "chikaya-national": {
                "fr": "Je comprends : vous cherchez le portail national des réclamations. J’ouvre la fiche correspondante, sans déposer de demande.",
                "ar": "فهمت أنك تبحث عن البوابة الوطنية للشكايات. سأفتح الصفحة المناسبة دون إيداع أي طلب.",
                "en": tr("voice.chikaya", "en"),
                "zgh": tr("voice.chikaya", "zgh"),
            },
            "permis-conduire": {
                "fr": "Je comprends : votre question concerne le permis de conduire. J’ouvre la fiche correspondante.",
                "ar": "فهمت أن سؤالك يتعلق برخصة السياقة. سأفتح الصفحة المناسبة.",
                "en": tr("voice.permis", "en"),
                "zgh": tr("voice.permis", "zgh"),
            },
            "cnss-salarie": {
                "fr": "Je comprends : vous parlez de l’immatriculation CNSS d’un salarié. J’ouvre la fiche correspondante.",
                "ar": "فهمت أن سؤالك يتعلق بترقيم الأجير لدى الصندوق الوطني للضمان الاجتماعي. سأفتح الصفحة المناسبة.",
                "en": tr("voice.cnss_salarie", "en"),
                "zgh": tr("voice.cnss_salarie", "zgh"),
            },
            "amo-salarie": {
                "fr": "Je comprends : votre question concerne l’AMO salarié. J’ouvre la fiche correspondante, sans confirmer aucun droit.",
                "ar": "فهمت أن سؤالك يتعلق بالتأمين الإجباري عن المرض للأجراء. سأفتح الصفحة المناسبة دون تأكيد أي حق.",
                "en": tr("voice.amo_salarie", "en"),
                "zgh": tr("voice.amo_salarie", "zgh"),
            },
        }
        return VoiceResponse(
            transcript=transcript,
            normalized=normalized,
            intent="find_service",
            service_id=service_id,
            query=None,
            category=category,
            confidence=confidence,
            language_detected=language,
            response=titles[service_id],
        )

    if any(phrase in normalized for phrase in GREETING_PHRASES):
        return VoiceResponse(
            transcript=transcript,
            normalized=normalized,
            intent="greeting",
            confidence=0.8,
            language_detected=language,
            response={
                "fr": "Bonjour. Dites-moi si votre question concerne le RNP, l’AMO, l’aide sociale, le permis de conduire ou une réclamation.",
                "ar": "مرحباً. أخبرني إن كان سؤالك يتعلق بالسجل الوطني للسكان أو التأمين الصحي أو الدعم الاجتماعي أو رخصة السياقة أو الشكايات.",
                "en": tr("voice.greeting", "en"),
                "zgh": tr("voice.greeting", "zgh"),
            },
        )

    return VoiceResponse(
        transcript=transcript,
        normalized=normalized,
        intent="unknown",
        confidence=0.0,
        language_detected=language,
        response={
            "fr": "Je n’ai pas identifié le service avec assez de certitude. Vous pouvez dire : RNP, AMO, aide sociale, permis de conduire ou réclamation. Sinon, utilisez la recherche écrite.",
            "ar": "لم أتمكن من تحديد الخدمة بدرجة كافية. يمكنك أن تقول: السجل الوطني للسكان، أو التأمين الصحي، أو الدعم الاجتماعي، أو رخصة السياقة، أو الشكاية. أو استعمل البحث الكتابي.",
            "en": tr("voice.unknown", "en"),
            "zgh": tr("voice.unknown", "zgh"),
        },
    )
