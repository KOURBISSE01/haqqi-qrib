from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, File, Header, HTTPException, UploadFile

from .case_routes import get_store
from .case_store import CaseStore
from .documents import MAX_BYTES, DocumentRejected, extract_fields, validate_image, validate_pdf
from .fhemni import FhemniReading, build_reading, enrich_reading

router = APIRouter(tags=["Fhemni — comprendre un courrier"])

def _reading(store: CaseStore, case_id: str, token: str | None) -> FhemniReading:
    if not store.authorize(case_id, token):
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    case = store.get_case(case_id)
    if case is None:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    return enrich_reading(build_reading(case), case)

@router.post("/fhemni/analyse")
async def analyse_document(
    file: Annotated[UploadFile, File()],
    store: Annotated[CaseStore, Depends(get_store)],
) -> dict:
    """Photo, scan ou PDF d'un courrier fictif : OCR si nécessaire, puis quatre réponses."""
    data = await file.read(MAX_BYTES + 1)
    await file.close()
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="Le fichier dépasse 10 Mo.")
    try:
        if data.startswith((b"\x89PNG", b"\xff\xd8\xff")):
            document = validate_image(data)
        else:
            document = validate_pdf(data)
    except DocumentRejected as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
    filename = Path(file.filename or "courrier").name[:120] or "courrier"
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
    reading = _reading(store, case_id, token)
    return {
        "case_id": case_id,
        "access_token": token,
        "reading": reading.model_dump(),
    }

@router.get("/cases/{case_id}/reading", response_model=FhemniReading)
def read_reading(
    case_id: str,
    store: Annotated[CaseStore, Depends(get_store)],
    x_case_token: Annotated[str | None, Header(alias="X-Case-Token")] = None,
) -> FhemniReading:
    return _reading(store, case_id, x_case_token)
