from .case_models import CaseOut, FieldOut, now_iso
from .civic_models import CasePlan, Explanation, PlanItem
from .i18n import t as tr

NOT_TRANSMITTED = "BROUILLON — À VÉRIFIER — NON TRANSMIS"


def confirmed(fields: list[FieldOut], key: str) -> FieldOut | None:
    field = next((item for item in fields if item.key == key), None)
    if field is None or field.current_value is None:
        return None
    if field.status not in {"found", "corrected"}:
        return None
    return field


def build_plan(case: CaseOut) -> CasePlan:
    fields = case.fields
    reference = confirmed(fields, "reference")
    date_courrier = confirmed(fields, "date_courrier")
    date_limite = confirmed(fields, "date_limite")
    piece = confirmed(fields, "piece_demandee")

    ambiguous = [field for field in fields if field.status == "ambiguous"]

    basis: list[str] = []
    reservations: list[dict[str, str]] = []
    sentences_fr: list[str] = []
    sentences_ar: list[str] = []
    sentences_en: list[str] = []
    sentences_zgh: list[str] = []

    if reference:
        basis.append(reference.id)
        sentences_fr.append(f"Le courrier fictif porte la référence {reference.current_value}.")
        sentences_ar.append(f"تحمل الرسالة الافتراضية المرجع {reference.current_value}.")
        sentences_en.append(tr("plan.ref", "en", value=reference.current_value))
        sentences_zgh.append(tr("plan.ref", "zgh", value=reference.current_value))
    if date_courrier:
        basis.append(date_courrier.id)
        sentences_fr.append(f"Il est daté du {date_courrier.current_value}.")
        sentences_ar.append(f"تاريخها {date_courrier.current_value}.")
        sentences_en.append(tr("plan.date", "en", value=date_courrier.current_value))
        sentences_zgh.append(tr("plan.date", "zgh", value=date_courrier.current_value))
    if date_limite:
        basis.append(date_limite.id)
        sentences_fr.append(f"La date limite indiquée est le {date_limite.current_value}.")
        sentences_ar.append(f"الأجل المذكور هو {date_limite.current_value}.")
        sentences_en.append(tr("plan.deadline", "en", value=date_limite.current_value))
        sentences_zgh.append(tr("plan.deadline", "zgh", value=date_limite.current_value))
    if piece:
        basis.append(piece.id)
        sentences_fr.append(f"La pièce demandée est : {piece.current_value}.")
        sentences_ar.append(f"الوثيقة المطلوبة هي: {piece.current_value}.")
        sentences_en.append(tr("plan.piece", "en", value=piece.current_value))
        sentences_zgh.append(tr("plan.piece", "zgh", value=piece.current_value))
    elif any(field.key == "piece_demandee" for field in fields):
        sentences_fr.append("Aucune pièce supplémentaire n’est indiquée dans ce courrier.")
        sentences_ar.append("لا توجد وثيقة إضافية مذكورة في هذه الرسالة.")
        sentences_en.append(tr("plan.no_piece", "en"))
        sentences_zgh.append(tr("plan.no_piece", "zgh"))

    for field in ambiguous:
        reservations.append({
            "fr": f"{field.label['fr']} : plusieurs valeurs possibles ({' / '.join(field.extracted_values)}). À confirmer avant utilisation.",
            "ar": f"{field.label['ar']} : توجد قيم متعددة ({' / '.join(field.extracted_values)}). يجب التأكيد قبل الاستعمال.",
            "en": tr("plan.reservation", "en", label=field.label.get("en", field.label["fr"]), values=" / ".join(field.extracted_values)),
            "zgh": tr("plan.reservation", "zgh", label=field.label.get("zgh", field.label["fr"]), values=" / ".join(field.extracted_values)),
        })
    if ambiguous:
        sentences_fr.append("Une information reste ambiguë et n’est pas utilisée comme confirmée.")
        sentences_ar.append("توجد معلومة غامضة لم تُستعمل كقيمة مؤكدة.")
        sentences_en.append(tr("plan.ambiguous_sentence", "en"))
        sentences_zgh.append(tr("plan.ambiguous_sentence", "zgh"))

    sentences_fr.append("Cette explication découle des champs confirmés du document fictif ; elle ne constitue pas une décision administrative.")
    sentences_ar.append("هذا الشرح مستخرج من الحقول المؤكدة للوثيقة الافتراضية، وليس قراراً إدارياً.")
    sentences_en.append(tr("plan.disclaimer", "en"))
    sentences_zgh.append(tr("plan.disclaimer", "zgh"))

    checklist: list[PlanItem] = []
    if ambiguous:
        field = ambiguous[0]
        second = field.extracted_values[1] if len(field.extracted_values) > 1 else "autre valeur"
        checklist.append(PlanItem(
            id="confirm-ambiguous",
            text={
                "fr": f"Confirmer {field.label['fr'].lower()} : {field.extracted_values[0]} ou {second}.",
                "ar": f"تأكيد {field.label['ar']} من بين القيم المذكورة في الوثيقة.",
                "en": tr("plan.check_ambiguous", "en", label=field.label.get("en", field.label["fr"]), first=field.extracted_values[0], second=field.extracted_values[1] if len(field.extracted_values) > 1 else "another value"),
                "zgh": tr("plan.check_ambiguous", "zgh", label=field.label.get("zgh", field.label["fr"]), first=field.extracted_values[0], second=field.extracted_values[1] if len(field.extracted_values) > 1 else "ⵜⴰⵏⵉⵍⵜ ⵜⴰⵢⴹ"),
            },
            field_key=field.key,
        ))
    if reference and not ambiguous:
        checklist.append(PlanItem(
            id="check-reference",
            text={
                "fr": f"Vérifier la référence du dossier : {reference.current_value}.",
                "ar": f"التحقق من مرجع الملف: {reference.current_value}.",
                "en": tr("plan.check_reference", "en", value=reference.current_value),
                "zgh": tr("plan.check_reference", "zgh", value=reference.current_value),
            },
            field_key=reference.key,
        ))
    if date_limite:
        checklist.append(PlanItem(
            id="check-deadline",
            text={
                "fr": f"Noter la date limite dans votre agenda : {date_limite.current_value}.",
                "ar": f"تدوين الأجل في مفكرتك: {date_limite.current_value}.",
                "en": tr("plan.check_deadline", "en", value=date_limite.current_value),
                "zgh": tr("plan.check_deadline", "zgh", value=date_limite.current_value),
            },
            field_key=date_limite.key,
        ))
    if piece:
        checklist.append(PlanItem(
            id="prepare-piece",
            text={
                "fr": f"Préparer ou vérifier la pièce demandée : {piece.current_value}.",
                "ar": f"إعداد أو التحقق من الوثيقة المطلوبة: {piece.current_value}.",
                "en": tr("plan.check_piece", "en", value=piece.current_value),
                "zgh": tr("plan.check_piece", "zgh", value=piece.current_value),
            },
            field_key=piece.key,
        ))
    elif any(field.key == "piece_demandee" for field in fields):
        checklist.append(PlanItem(
            id="no-extra-piece",
            text={
                "fr": "Aucune pièce supplémentaire n’est indiquée. Vérifier auprès du service compétent si une autre pièce est nécessaire.",
                "ar": "لا توجد وثيقة إضافية مذكورة. تحقق لدى المصلحة المختصة إن كانت هناك وثيقة أخرى ضرورية.",
                "en": tr("plan.check_no_piece", "en"),
                "zgh": tr("plan.check_no_piece", "zgh"),
            },
            field_key="piece_demandee",
        ))
    checklist.append(PlanItem(
        id="no-submission",
        text={
            "fr": "Présenter le document original au service compétent ; ce brouillon n’est pas une transmission.",
            "ar": "تقديم الوثيقة الأصلية إلى المصلحة المختصة؛ هذه المسودة ليست إرسالاً.",
            "en": tr("plan.check_submit", "en"),
            "zgh": tr("plan.check_submit", "zgh"),
        },
    ))

    draft_lines = [NOT_TRANSMITTED, ""]
    if reference:
        draft_lines.append(f"Référence : {reference.current_value}")
    if date_courrier:
        draft_lines.append(f"Date du courrier : {date_courrier.current_value}")
    if date_limite:
        draft_lines.append(f"Date limite : {date_limite.current_value}")
    if piece:
        draft_lines.append(f"Pièce demandée : {piece.current_value}")
    draft_lines.extend([
        "",
        "Points à vérifier :",
        *[f"- {item.text['fr']}" for item in checklist],
        "",
        "Ce texte est un brouillon de préparation. Il n’a été déposé auprès d’aucune administration.",
    ])

    return CasePlan(
        case_id=case.id,
        explanation=Explanation(
            text={
                "fr": " ".join(sentences_fr),
                "ar": " ".join(sentences_ar),
                "en": " ".join(sentences_en),
                "zgh": " ".join(sentences_zgh),
            },
            basis=basis,
            reservations=reservations,
        ),
        checklist=checklist,
        draft="\n".join(draft_lines),
        draft_notice="Export de préparation uniquement — aucun dépôt officiel.",
        generated_at=now_iso(),
    )
