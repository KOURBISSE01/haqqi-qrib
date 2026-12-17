import os
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Response, UploadFile

from .case_models import (
    CaseCreated,
    CaseOut,
    DraftOut,
    DraftUpdate,
    FieldCorrection,
    SampleImport,
    SampleInfo,
)
from .case_store import CaseStore
from .documents import (
    MAX_BYTES,
    DocumentRejected,
    extract_fields,
    load_sample,
    validate_image,
    validate_pdf,
)

router = APIRouter(prefix="/cases", tags=["dossiers privés"])

SAMPLE_METADATA = (
    SampleInfo(
        id="complement",
        title="Courrier de pièces complémentaires",
        description="Référence, dates et pièce demandée identifiables dans le texte.",
        filename="complement.pdf",
        title_ar="رسالة طلب وثائق إضافية",
        description_ar="مرجع وتواريخ ووثيقة مطلوبة واضحة في النص.",
    ),
    SampleInfo(
        id="relance",
        title="Notification de suivi",
        description="Aucune pièce supplémentaire n’est indiquée dans ce courrier.",
        filename="relance.pdf",
        title_ar="إشعار بالتتبع",
        description_ar="لا توجد وثيقة إضافية مطلوبة في هذه الرسالة.",
    ),
    SampleInfo(
        id="ambigu",
        title="Courrier avec deux références",
        description="La référence est ambiguë et reste à confirmer.",
        filename="ambigu.pdf",
        title_ar="رسالة بمرجعين مختلفين",
        description_ar="المرجع غامض ويبقى بحاجة إلى تأكيد.",
    ),
    SampleInfo(
        id="scan",
        title="Courrier scanné fictif — OCR",
        description="PDF image sans texte : OCR par API vision si configurée, sinon OCR local.",
        filename="scan.pdf",
        title_ar="رسالة ممسوحة افتراضية — OCR",
        description_ar="ملف PDF صورة بدون نص: OCR عبر واجهة الرؤية أو محلياً.",
    ),
    SampleInfo(
        id="photo",
        title="Photo fictive d’un courrier — Fhemni",
        description="Image PNG : OCR direct de la photo, puis champs, plan et actions.",
        filename="photo-fictif.png",
        title_ar="صورة افتراضية لرسالة — فهمني",
        description_ar="صورة PNG: قراءة مباشرة للصورة ثم الحقول والخطة.",
    ),
)


def get_store() -> CaseStore:
    db_path = os.environ.get("HAQQI_DB_PATH", str(Path(__file__).parent / "data" / "haqqi.sqlite3"))
    return CaseStore(db_path)


def require_case(
    case_id: str,
    x_case_token: Annotated[str | None, Header(alias="X-Case-Token")] = None,
    store: CaseStore = Depends(get_store),
) -> CaseStore:
    if not store.authorize(case_id, x_case_token):
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    return store


@router.get("/samples", response_model=list[SampleInfo])
def list_samples() -> list[SampleInfo]:
    return list(SAMPLE_METADATA)


@router.post("/samples", response_model=CaseCreated, status_code=201)
def import_sample(payload: SampleImport, store: CaseStore = Depends(get_store)) -> CaseCreated:
    try:
        path, filename = load_sample(payload.sample_id)
        data = path.read_bytes()
        document = validate_image(data) if filename.endswith((".png", ".jpg", ".jpeg")) else validate_pdf(data)
    except DocumentRejected as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
    case_id, token = store.create_case()
    store.add_document(
        case_id,
        filename,
        len(document.pages),
        extract_fields(document.pages, document.ocr_pages),
        extraction=document.extraction,
        ocr_pages=document.ocr_pages,
        ocr_engine=document.ocr_engine,
    )
    return CaseCreated(id=case_id, access_token=token)


@router.post("", response_model=CaseCreated, status_code=201)
def create_case(store: CaseStore = Depends(get_store)) -> CaseCreated:
    case_id, token = store.create_case()
    return CaseCreated(id=case_id, access_token=token)


@router.post("/{case_id}/documents", response_model=CaseOut, status_code=201)
async def upload_document(
    file: UploadFile,
    store: CaseStore = Depends(require_case),
    case_id: str = "",
) -> CaseOut:
    if os.environ.get("HAQQI_TEAM_UPLOAD") != "1":
        raise HTTPException(
            status_code=403,
            detail="Le téléversement libre est réservé à la recette de l’équipe.",
        )
    data = await file.read(MAX_BYTES + 1)
    await file.close()
    try:
        document = validate_image(data) if data.startswith((b"\x89PNG", b"\xff\xd8\xff")) else validate_pdf(data)
    except DocumentRejected as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
    filename = Path(file.filename or "document.pdf").name[:120] or "document.pdf"
    store.add_document(
        case_id,
        filename,
        len(document.pages),
        extract_fields(document.pages, document.ocr_pages),
        extraction=document.extraction,
        ocr_pages=document.ocr_pages,
        ocr_engine=document.ocr_engine,
    )
    return store.get_case(case_id)  # type: ignore[return-value]


@router.get("/{case_id}", response_model=CaseOut)
def read_case(store: CaseStore = Depends(require_case), case_id: str = "") -> CaseOut:
    case = store.get_case(case_id)
    if case is None:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    return case


@router.patch("/{case_id}/fields/{field_id}", response_model=CaseOut)
def correct_field(
    field_id: str,
    correction: FieldCorrection,
    store: CaseStore = Depends(require_case),
    case_id: str = "",
) -> CaseOut:
    value = " ".join(correction.value.split())
    if not value:
        raise HTTPException(status_code=422, detail="La valeur corrigée est vide.")
    if not store.correct_field(case_id, field_id, value):
        raise HTTPException(status_code=404, detail="Champ introuvable")
    return store.get_case(case_id)  # type: ignore[return-value]


@router.delete("/{case_id}", status_code=204)
def delete_case(store: CaseStore = Depends(require_case), case_id: str = "") -> Response:
    store.delete_case(case_id)
    return Response(status_code=204)

@router.get("/{case_id}/draft", response_model=DraftOut)
def read_draft(store: CaseStore = Depends(require_case), case_id: str = "") -> DraftOut:
    draft = store.get_draft(case_id)
    if draft is None:
        return DraftOut(case_id=case_id, text=None, revision=0, updated_at=None)
    return draft

@router.put("/{case_id}/draft", response_model=DraftOut)
def save_draft(
    payload: DraftUpdate,
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key")] = None,
    store: CaseStore = Depends(require_case),
    case_id: str = "",
) -> DraftOut:
    if not idempotency_key or not idempotency_key.strip() or len(idempotency_key) > 120:
        raise HTTPException(status_code=422, detail="Clé d’idempotence requise")
    status, draft = store.save_draft(
        case_id,
        payload.text,
        payload.base_revision,
        idempotency_key.strip(),
    )
    if status == "conflict":
        raise HTTPException(status_code=409, detail="draft_conflict")
    if status == "idempotency_conflict":
        raise HTTPException(status_code=409, detail="idempotency_conflict")
    if draft is None:
        raise HTTPException(status_code=500, detail="Brouillon non enregistré")
    return draft
