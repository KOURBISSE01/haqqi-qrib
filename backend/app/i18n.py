"""Traductions en/zgh pour les textes générés côté serveur.

Les clés `fr` et `ar` restent la référence ; `en` et `zgh` sont ajoutées en
complément. `with_extra` complète un dictionnaire localisé existant.
"""

from __future__ import annotations

EN: dict[str, str] = {
    # Champs extraits
    "field.reference": "File reference",
    "field.date_courrier": "Letter date",
    "field.date_limite": "Deadline",
    "field.piece_demandee": "Requested document",
    # Types de document
    "doc.ambiguous": "Administrative letter — information to confirm",
    "doc.pieces": "Administrative letter — request for additional documents",
    "doc.followup": "Follow-up notice — no document requested",
    "doc.generic": "Fictional administrative letter",
    # Fhemni
    "fhemni.confirm": "To confirm — {label}: {values}",
    "fhemni.missing": "Not stated in the letter — {label}",
    "fhemni.next_ambiguous": "Check the ambiguous information on the original letter, then correct it before preparing the steps.",
    "fhemni.next_piece": "Collect the requested document and present it to the service named on the letter. This application files nothing.",
    "fhemni.next_none": "No document is requested in this letter. Keep it and check with the relevant service whether proof is needed.",
    "fhemni.next_generic": "Read the original letter again or ask a relay for help before taking any step.",
    "fhemni.deadline_missing": "No readable deadline: it is not guessed, ask the service.",
    # Plan
    "plan.ref": "The fictional letter carries reference {value}.",
    "plan.date": "It is dated {value}.",
    "plan.deadline": "The stated deadline is {value}.",
    "plan.piece": "The requested document is: {value}.",
    "plan.no_piece": "No additional document is stated in this letter.",
    "plan.reservation": "{label}: several possible values ({values}). To confirm before use.",
    "plan.ambiguous_sentence": "One piece of information remains ambiguous and is not used as confirmed.",
    "plan.disclaimer": "This explanation follows from the confirmed fields of the fictional document; it is not an administrative decision.",
    "plan.check_ambiguous": "Confirm {label}: {first} or {second}.",
    "plan.check_reference": "Check the file reference: {value}.",
    "plan.check_deadline": "Note the deadline in your diary: {value}.",
    "plan.check_piece": "Prepare or check the requested document: {value}.",
    "plan.check_no_piece": "No additional document is stated. Check with the relevant service whether another document is needed.",
    "plan.check_submit": "Show the original document to the relevant service; this draft is not a submission.",
    "plan.draft_notice": "Preparation export only — no official filing.",
    # Voix
    "voice.read_aloud": "I can read the explanation aloud. Use the \"Listen\" button on the page or the plan.",
    "voice.greeting": "Hello. Tell me if your question is about the RNP, AMO, social assistance, the driving licence or a complaint.",
    "voice.unknown": "I could not identify the service with enough certainty. You can say: RNP, AMO, social assistance, driving licence or complaint. Otherwise, use the written search.",
    "voice.rnp": "I understand: you want to prepare the RNP registration. I am opening the matching page.",
    "voice.amo": "I understand: your question is about AMO Tadamon. I am opening the matching page, without confirming any right.",
    "voice.cnss_reclamation": "I understand: you are looking for the CNSS complaint channel. I am opening the matching page, without filing anything.",
    "voice.asd": "I understand: your question is about direct social assistance. I am opening the matching page, without checking your eligibility.",
    "voice.rsu": "I understand: you are asking about the unified social register. I am opening the matching page.",
    "voice.chikaya": "I understand: you are looking for the national complaints portal. I am opening the matching page, without filing anything.",
    "voice.permis": "I understand: your question is about the driving licence. I am opening the matching page.",
    "voice.cnss_salarie": "I understand: you are asking about CNSS registration for an employee. I am opening the matching page.",
    "voice.amo_salarie": "I understand: your question is about AMO employee cover. I am opening the matching page, without confirming any right.",
}

ZGH: dict[str, str] = {
    # Champs extraits
    "field.reference": "ⵓⵟⵟⵓⵏ ⵏ ⵓⴼⴰⵢⵍ",
    "field.date_courrier": "ⴰⵣⵣⴰⵢ ⵏ ⵜⵓⵔⴰⵢⵜ",
    "field.date_limite": "ⴰⵣⵣⴰⵢ ⵉⵎⵙⴰⵙⴰⵏ",
    "field.piece_demandee": "ⵜⴰⵎⵓⵔⵜ ⵉⵜⵜⵓⵙⵓⵜⵔⵏ",
    # Types de document
    "doc.ambiguous": "ⵜⴰⵓⵔⴰⵢⵜ ⵜⴰⵏⵎⵙⴰⵙⴰⵏⵜ — ⵉⵏⵖⵎⵉⵙ ⵉⵍⵍⴰ ⴰⴷ ⵜⵜⵓⵙⵙⵏⵜⵎ",
    "doc.pieces": "ⵜⴰⵓⵔⴰⵢⵜ ⵜⴰⵏⵎⵙⴰⵙⴰⵏⵜ — ⴰⵙⵓⵜⵔ ⵏ ⵜⵎⵓⵔⴰ ⵜⵉⵎⵢⴰⴷⴷⴰⵙⵉⵏ",
    "doc.followup": "ⵜⴰⵙⵏⵉⵍⵜ ⵏ ⵓⵎⵓⵙⵙⵓ — ⵓⵔ ⵉⵍⵍⴰ ⵓⵙⵓⵜⵔ ⵏ ⵜⵎⵓⵔⵜ",
    "doc.generic": "ⵜⴰⵓⵔⴰⵢⵜ ⵜⴰⵏⵎⵙⴰⵙⴰⵏⵜ ⵜⴰⵙⵏⵓⵍⴼⴰⵏⵜ",
    # Fhemni
    "fhemni.confirm": "ⴰⴷ ⵜⵜⵓⵙⵙⵏⵜⵎ — {label}: {values}",
    "fhemni.missing": "ⵓⵔ ⵉⵜⵜⵓⵙⵎⴰⵍ ⴳ ⵜⵓⵔⴰⵢⵜ — {label}",
    "fhemni.next_ambiguous": "ⵙⵙⵏⵜⵎ ⵉⵏⵖⵎⵉⵙ ⴰⵎⵢⴰⵏ ⴳ ⵜⵓⵔⴰⵢⵜ ⵜⴰⵣⴰⵢⵔⴰⵏⵜ, ⵓⵔ ⵜⵙⵙⵏⵜⵎ ⴷⴰⵜ ⵏ ⵓⵙⵙⴳⵎ ⵏ ⵜⵉⵔⴳⵉⵏ.",
    "fhemni.next_piece": "ⵍⵍⵎⵎⴷ ⵜⴰⵎⵓⵔⵜ ⵉⵜⵜⵓⵙⵓⵜⵔⵏ ⴷ ⵜⴰⵙⵜ ⵖⵔ ⵜⵎⴰⵡⴰⵙⵜ ⵉⵜⵜⵓⵙⵎⴰⵍⵏ ⴳ ⵜⵓⵔⴰⵢⵜ. ⴰⵎⵙⴳⴷⴰⵢ ⴰⴷ ⵓⵔ ⵉⵙⵓⴳⵓⵔ ⴽⵔⴰ.",
    "fhemni.next_none": "ⵓⵔ ⵉⵍⵍⴰ ⵓⵙⵓⵜⵔ ⵏ ⵜⵎⵓⵔⵜ ⴳ ⵜⵓⵔⴰⵢⵜ ⴰⴷ. ⵃⴹⵓ ⵜⵜ ⴷ ⵙⵙⵏⵜⵎ ⵖⵔ ⵜⵎⴰⵡⴰⵙⵜ ⵉⵎⵙⴰⵙⴰⵏ ⵎⴰⵢⴷ ⵜⵍⵍⴰ ⵜⵎⵓⵔⵜ.",
    "fhemni.next_generic": "ⵙⵙⵏ ⵜⵓⵔⴰⵢⵜ ⵜⴰⵣⴰⵢⵔⴰⵏⵜ ⵏⵖ ⵙⵓⵜⵔ ⵜⵉⵡⵉⵙⵉ ⵙⵖⵓⵔ ⵓⵎⵙⵏⵓⴱⴳ ⴷⴰⵜ ⵏ ⴽⵓ ⵜⴰⵔⴳⴰ.",
    "fhemni.deadline_missing": "ⵓⵔ ⵉⵍⵍⴰ ⵓⵣⵣⴰⵢ ⵉⵎⵔⵔⴰⵡ: ⵓⵔ ⵉⵜⵜⵓⵙⵉⵙⵏ, ⵙⵙⵏ ⵜⵜ ⴳ ⵜⵎⴰⵡⴰⵙⵜ.",
    # Plan
    "plan.ref": "ⵜⵓⵔⴰⵢⵜ ⵜⴰⵙⵏⵓⵍⴼⴰⵏⵜ ⵜⵍⵍⴰ ⵙ ⵓⵟⵟⵓⵏ {value}.",
    "plan.date": "ⴰⵣⵣⴰⵢ ⵏⵙ {value}.",
    "plan.deadline": "ⴰⵣⵣⴰⵢ ⵉⵎⵙⴰⵙⴰⵏ ⵉⵜⵜⵓⵙⵎⴰⵍⵏ ⵉⴳⴰ {value}.",
    "plan.piece": "ⵜⴰⵎⵓⵔⵜ ⵉⵜⵜⵓⵙⵓⵜⵔⵏ ⵜⴳⴰ: {value}.",
    "plan.no_piece": "ⵓⵔ ⵜⵍⵍⴰ ⵜⵎⵓⵔⵜ ⵜⴰⵎⵢⴰⴷⴷⴰⵙⵜ ⴳ ⵜⵓⵔⴰⵢⵜ ⴰⴷ.",
    "plan.reservation": "{label}: ⵜⵍⵍⴰⵏ ⵜⵉⵏⵉⵍⴰ ⵉⵥⵉⵍⵏ ({values}). ⴰⴷ ⵜⵜⵓⵙⵙⵏⵜⵎ ⴷⴰⵜ ⵏ ⵓⵙⵙⵎⵔⵙ.",
    "plan.ambiguous_sentence": "ⵜⵍⵍⴰ ⵜⵎⴰⵢⵏⵜ ⵜⵓⵔⴷⵉⵜ ⴷ ⵓⵔ ⵜⵜⵓⵙⵎⵔⴰⵙ ⴰⵎ ⵜⴰⵎⴰⵜⴰⵢⵜ.",
    "plan.disclaimer": "ⴰⵙⵏⵎⴰⵍ ⴰⴷ ⵉⴷⴼⴰ ⵙⵖⵓⵔ ⵉⴳⵔⴰⵏ ⵉⵜⵜⵓⵙⵙⵏⵜⵎⵏ ⵏ ⵜⵓⵔⴰⵢⵜ ⵜⴰⵙⵏⵓⵍⴼⴰⵏⵜ; ⵓⵔ ⵉⴳⵉ ⵓⵙⵎⴳⵔⴷ ⴰⵏⵎⵙⴰⵙⴰⵏ.",
    "plan.check_ambiguous": "ⵙⵙⵏⵜⵎ {label}: {first} ⵏⵖ {second}.",
    "plan.check_reference": "ⵙⵙⵏⵜⵎ ⵓⵟⵟⵓⵏ ⵏ ⵓⴼⴰⵢⵍ: {value}.",
    "plan.check_deadline": "ⵙⵙⴽⵜⵉ ⴰⵣⵣⴰⵢ ⵉⵎⵙⴰⵙⴰⵏ ⴳ ⵓⵎⴰⵡⴰⵍ ⵏⴽ: {value}.",
    "plan.check_piece": "ⵙⵙⴳⵎ ⵏⵖ ⵙⵙⵏⵜⵎ ⵜⴰⵎⵓⵔⵜ ⵉⵜⵜⵓⵙⵓⵜⵔⵏ: {value}.",
    "plan.check_no_piece": "ⵓⵔ ⵜⵍⵍⴰ ⵜⵎⵓⵔⵜ ⵜⴰⵎⵢⴰⴷⴷⴰⵙⵜ. ⵙⵙⵏⵜⵎ ⵖⵔ ⵜⵎⴰⵡⴰⵙⵜ ⵉⵎⵙⴰⵙⴰⵏ ⵎⴰⵢⴷ ⵜⵍⵍⴰ ⵜⵎⵓⵔⵜ ⵜⴰⵢⴹ.",
    "plan.check_submit": "ⵙⵎⴰⵍ ⵜⴰⵎⵓⵔⵜ ⵜⴰⵣⴰⵢⵔⴰⵏⵜ ⵖⵔ ⵜⵎⴰⵡⴰⵙⵜ ⵉⵎⵙⴰⵙⴰⵏ; ⵜⴰⵙⵏⴰ ⴰⴷ ⵓⵔ ⵜⴳⵉ ⴰⵙⵓⴳⵓⵔ.",
    "plan.draft_notice": "ⴰⵙⵓⴼⵖ ⵏ ⵓⵙⵙⴳⵎ ⵅⴰⵍⵉ — ⵓⵔ ⵉⵍⵍⴰ ⵓⵙⵓⴳⵓⵔ ⴰⵎⴰⵙⵙⴰⵏ.",
    # Voix
    "voice.read_aloud": "ⵔⵉⵖ ⴰⴷ ⵖⵔⵖ ⴰⵙⵏⵎⴰⵍ ⵉⵜⵜⵓⵙⵎⴰⵍⵏ ⵙ ⵉⵎⵉ. ⵙⵙⵎⵔⵙ ⵜⴰⴼⵔⴽⵜ «ⵙⵙⴼⵍⴷ» ⴳ ⵜⴰⵙⵏⴰ ⵏⵖ ⴳ ⵜⵙⵏⵙⴰ.",
    "voice.greeting": "ⴰⵣⵓⵍ. ⵉⵏⵉ ⵉⵢⵉ ⵎⴰⵢⴷ ⵓⵙⵓⵍⴼ ⵏⴽ ⵉⵎⵙⴰⵙⴰ ⴷ RNP, AMO, ⵜⵉⵔⵎⵉⵜ ⵜⴰⵏⴰⵎⵓⵏⵜ, ⵜⴰⵙⵔⴳⵉⵜ ⵏ ⵓⵙⵓⴷⵔ ⵏⵖ ⴰⵛⵛⴽⴰⵢ.",
    "voice.unknown": "ⵓⵔ ⵉⵣⵎⵉⵔⵖ ⴰⴷ ⵙⵙⵏⵖ ⵜⴰⵎⴰⵡⴰⵙⵜ ⵙ ⵜⵎⴰⵏⵜ. ⵜⵣⵎⵔⵎ ⴰⴷ ⵜⵉⵏⵉⵎ: RNP, AMO, ⵜⵉⵔⵎⵉⵜ ⵜⴰⵏⴰⵎⵓⵏⵜ, ⵜⴰⵙⵔⴳⵉⵜ ⵏ ⵓⵙⵓⴷⵔ ⵏⵖ ⴰⵛⵛⴽⴰⵢ. ⵏⵖ ⵙⵙⵎⵔⵙ ⵓⵔⵣⵣⵓ ⵉⵜⵜⵓⵙⴽⴰⵔⵏ.",
    "voice.rnp": "ⴼⵀⵎⵖ: ⵜⵔⵉⵜ ⴰⴷ ⵜⵙⵙⴳⵎⵜ ⴰⵣⵎⵎⴻⵎ ⴳ RNP. ⵔⵉⵖ ⴰⴷ ⵍⴽⵎⵖ ⵜⴰⵙⵏⴰ ⵉⵎⵙⴰⵙⴰⵏ.",
    "voice.amo": "ⴼⵀⵎⵖ: ⵓⵙⵓⵍⴼ ⵏⴽ ⵉⵎⵙⴰⵙⴰ ⴷ AMO Tadamon. ⵔⵉⵖ ⴰⴷ ⵍⴽⵎⵖ ⵜⴰⵙⵏⴰ ⵉⵎⵙⴰⵙⴰⵏ, ⴱⵍⴰ ⴰⵙⵙⵏⵜⵎ ⵏ ⵓⵣⵔⴼ.",
    "voice.cnss_reclamation": "ⴼⵀⵎⵖ: ⵜⵔⵉⵜ ⵜⴰⵙⵔⴳⵉⵜ ⵏ ⵓⵛⵛⴽⴰⵢ CNSS. ⵔⵉⵖ ⴰⴷ ⵍⴽⵎⵖ ⵜⴰⵙⵏⴰ ⵉⵎⵙⴰⵙⴰⵏ, ⴱⵍⴰ ⴰⵙⵓⴳⵓⵔ ⵏ ⴽⵔⴰ.",
    "voice.asd": "ⴼⵀⵎⵖ: ⵓⵙⵓⵍⴼ ⵏⴽ ⵉⵎⵙⴰⵙⴰ ⴷ ⵜⵉⵔⵎⵉⵜ ⵜⴰⵏⴰⵎⵓⵏⵜ ⵜⴰⵙⵔⵉⵔⵜ. ⵔⵉⵖ ⴰⴷ ⵍⴽⵎⵖ ⵜⴰⵙⵏⴰ ⵉⵎⵙⴰⵙⴰⵏ, ⴱⵍⴰ ⴰⵙⵙⵏⵜⵎ ⵏ ⵜⵎⵓⵔⵜ.",
    "voice.rsu": "ⴼⵀⵎⵖ: ⵜⵔⵉⵜ ⴰⴷ ⵜⵙⵙⵏⵜⵎⵜ ⵜⴰⴷⴷⴰⵔⵜ ⵏⴽ ⴳ ⵓⵙⵓⴳⴳⴰⵙ ⴰⵏⴰⵎⵓⵏ ⴰⵎⵢⴰⵏⴰⵡ. ⵔⵉⵖ ⴰⴷ ⵍⴽⵎⵖ ⵜⴰⵙⵏⴰ ⵉⵎⵙⴰⵙⴰⵏ.",
    "voice.chikaya": "ⴼⵀⵎⵖ: ⵜⵔⵉⵜ ⴰⵙⴳⵔ ⴰⵏⴰⵎⵓⵔ ⵏ ⵉⵛⵛⴽⴰⵢⵏ. ⵔⵉⵖ ⴰⴷ ⵍⴽⵎⵖ ⵜⴰⵙⵏⴰ ⵉⵎⵙⴰⵙⴰⵏ, ⴱⵍⴰ ⴰⵙⵓⴳⵓⵔ ⵏ ⴽⵔⴰ.",
    "voice.permis": "ⴼⵀⵎⵖ: ⵓⵙⵓⵍⴼ ⵏⴽ ⵉⵎⵙⴰⵙⴰ ⴷ ⵜⴰⵙⵔⴳⵉⵜ ⵏ ⵓⵙⵓⴷⵔ. ⵔⵉⵖ ⴰⴷ ⵍⴽⵎⵖ ⵜⴰⵙⵏⴰ ⵉⵎⵙⴰⵙⴰⵏ.",
    "voice.cnss_salarie": "ⴼⵀⵎⵖ: ⵓⵙⵓⵍⴼ ⵏⴽ ⵉⵎⵙⴰⵙⴰ ⴷ ⵓⵙⵙⵏⵜⵎ CNSS ⵏ ⵓⵎⵙⵓⴳⴳⵯⴰⵙ. ⵔⵉⵖ ⴰⴷ ⵍⴽⵎⵖ ⵜⴰⵙⵏⴰ ⵉⵎⵙⴰⵙⴰⵏ.",
    "voice.amo_salarie": "ⴼⵀⵎⵖ: ⵓⵙⵓⵍⴼ ⵏⴽ ⵉⵎⵙⴰⵙⴰ ⴷ AMO ⴰⵎⵙⵓⴳⴳⵯⴰⵙ. ⵔⵉⵖ ⴰⴷ ⵍⴽⵎⵖ ⵜⴰⵙⵏⴰ ⵉⵎⵙⴰⵙⴰⵏ, ⴱⵍⴰ ⴰⵙⵙⵏⵜⵎ ⵏ ⵓⵣⵔⴼ.",
}


def t(key: str, lang: str, **values: str) -> str:
    """Traduit une clé vers `en`/`zgh` (repli : français si absent)."""
    table = EN if lang == "en" else ZGH if lang == "zgh" else None
    if table is None or key not in table:
        return ""
    return table[key].format(**values)


def with_extra(localized: dict[str, str], *keys: tuple[str, str]) -> dict[str, str]:
    """Complète un dict localisé fr/ar avec les variantes en/zgh fournies.

    `keys` contient des paires (langue, texte) : ("en", "..."), ("zgh", "...").
    """
    result = dict(localized)
    for lang, value in keys:
        if lang in ("en", "zgh") and value:
            result[lang] = value
    return result
