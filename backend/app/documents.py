from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

from pypdf import PdfReader

from . import model_api

MAX_BYTES = 10 * 1024 * 1024
MAX_PAGES = 5
MAX_TEXT_CHARS = 50_000
MAX_OCR_PAGES = 5
FICTIONAL_MARKER = "DOCUMENT FICTIF"
TESSDATA_DIR = Path(__file__).parent / "data" / "tessdata"
OCR_LANGUAGES = "fra+ara"


class DocumentRejected(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


class OcrUnavailable(Exception):
    """Aucun moteur OCR (API vision ni Tesseract local) n'est disponible."""


@dataclass(frozen=True)
class ExtractedField:
    key: str
    label: dict[str, str]
    extracted_values: list[str]
    current_value: str | None
    status: str
    page: int | None
    excerpt: str | None
    source: str = "text"


@dataclass(frozen=True)
class ExtractedDocument:
    pages: list[tuple[int, str]]
    extraction: str
    ocr_pages: tuple[int, ...] = ()
    ocr_engine: str | None = None


SPECS = (
    (
        "reference",
        {"fr": "Référence du dossier", "ar": "مرجع الملف", "en": "File reference", "zgh": "ⵓⵟⵟⵓⵏ ⵏ ⵓⴼⴰⵢⵍ"},
        re.compile(r"Référence\s*:\s*([^\n\r]+)", re.IGNORECASE),
    ),
    (
        "date_courrier",
        {"fr": "Date du courrier", "ar": "تاريخ المراسلة", "en": "Letter date", "zgh": "ⴰⵣⵣⴰⵢ ⵏ ⵜⵓⵔⴰⵢⵜ"},
        re.compile(r"Date du courrier\s*:\s*([^\n\r]+)", re.IGNORECASE),
    ),
    (
        "date_limite",
        {"fr": "Date limite", "ar": "الأجل المحدد", "en": "Deadline", "zgh": "ⴰⵣⵣⴰⵢ ⵉⵎⵙⴰⵙⴰⵏ"},
        re.compile(r"Date limite\s*:\s*([^\n\r]+)", re.IGNORECASE),
    ),
    (
        "piece_demandee",
        {"fr": "Pièce demandée", "ar": "الوثيقة المطلوبة", "en": "Requested document", "zgh": "ⵜⴰⵎⵓⵔⵜ ⵉⵜⵜⵓⵙⵓⵜⵔⵏ"},
        re.compile(r"Pièce demandée\s*:\s*([^\n\r]+)", re.IGNORECASE),
    ),
)


def _run_ocr(image_path: Path) -> str:
    tesseract = shutil.which("tesseract")
    if tesseract is None:
        raise DocumentRejected(503, "OCR indisponible sur le serveur.")
    result = subprocess.run(
        [
            tesseract,
            str(image_path),
            "stdout",
            "-l",
            OCR_LANGUAGES,
            "--tessdata-dir",
            str(TESSDATA_DIR),
            "--psm",
            "3",
        ],
        capture_output=True,
        text=True,
        timeout=45,
        check=False,
    )
    if result.returncode != 0:
        raise DocumentRejected(503, "OCR indisponible ou données linguistiques manquantes.")
    return result.stdout.strip()


def _render_pdf_pages(data: bytes, page_numbers: list[int]) -> dict[int, Path]:
    """Convertit les pages demandées en PNG dans un dossier temporaire."""
    pdftoppm = shutil.which("pdftoppm")
    if pdftoppm is None:
        raise DocumentRejected(503, "OCR indisponible : pdftoppm manquant.")
    # Le dossier temporaire est supprimé à la sortie du contexte appelant.
    directory = Path(tempfile.mkdtemp(prefix="haqqi-ocr-"))
    pdf_path = directory / "document.pdf"
    pdf_path.write_bytes(data)
    images: dict[int, Path] = {}
    for page_number in page_numbers:
        prefix = directory / f"page-{page_number}"
        try:
            conversion = subprocess.run(
                [
                    pdftoppm,
                    "-f",
                    str(page_number),
                    "-l",
                    str(page_number),
                    "-r",
                    "200",
                    "-png",
                    "-singlefile",
                    str(pdf_path),
                    str(prefix),
                ],
                capture_output=True,
                timeout=30,
                check=False,
            )
        except subprocess.TimeoutExpired as exc:
            raise DocumentRejected(504, "OCR dépassé : la page a mis trop de temps.") from exc
        image_path = prefix.with_suffix(".png")
        if conversion.returncode != 0 or not image_path.exists():
            raise DocumentRejected(503, "Impossible de convertir la page PDF pour l’OCR.")
        images[page_number] = image_path
    return images


def _ocr_pdf_pages(
    data: bytes,
    page_numbers: list[int],
    *,
    provider: str = "auto",
    model: str | None = None,
) -> tuple[dict[int, str], str, str | None]:
    """OCR des pages : API vision si demandée/configurée, sinon Tesseract local.

    Retourne (textes par page, moteur utilisé, raison de repli éventuelle).
    """
    chosen = provider
    if chosen == "auto":
        chosen = "api" if model_api.capabilities()["vision_ocr"]["configured"] else "local"

    if chosen == "api":
        directory: Path | None = None
        try:
            images = _render_pdf_pages(data, page_numbers)
            directory = next(iter(images.values())).parent if images else None
            results = {
                number: model_api.vision_ocr(image.read_bytes(), model=model)
                for number, image in images.items()
            }
            return results, "api", None
        except model_api.ModelError as exc:
            # Repli local explicite si l'API échoue et que Tesseract est installé.
            if shutil.which("tesseract") is not None:
                results = _local_ocr(data, page_numbers)
                return results, "local", exc.code
            raise DocumentRejected(503, f"OCR API indisponible ({exc.code}) et aucun OCR local.") from exc
        finally:
            if directory is not None:
                shutil.rmtree(directory, ignore_errors=True)

    return _local_ocr(data, page_numbers), "local", None


def _local_ocr(data: bytes, page_numbers: list[int]) -> dict[int, str]:
    results: dict[int, str] = {}
    with tempfile.TemporaryDirectory(prefix="haqqi-ocr-") as directory:
        pdf_path = Path(directory) / "document.pdf"
        pdf_path.write_bytes(data)
        for page_number in page_numbers:
            prefix = Path(directory) / f"page-{page_number}"
            try:
                conversion = subprocess.run(
                    [
                        shutil.which("pdftoppm") or "pdftoppm",
                        "-f",
                        str(page_number),
                        "-l",
                        str(page_number),
                        "-r",
                        "200",
                        "-png",
                        "-singlefile",
                        str(pdf_path),
                        str(prefix),
                    ],
                    capture_output=True,
                    timeout=30,
                    check=False,
                )
            except subprocess.TimeoutExpired as exc:
                raise DocumentRejected(504, "OCR dépassé : la page a mis trop de temps.") from exc
            image_path = prefix.with_suffix(".png")
            if conversion.returncode != 0 or not image_path.exists():
                raise DocumentRejected(503, "Impossible de convertir la page PDF pour l’OCR.")
            try:
                results[page_number] = _run_ocr(image_path)
            except subprocess.TimeoutExpired as exc:
                raise DocumentRejected(504, "OCR dépassé : la page a mis trop de temps.") from exc
    return results


PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
JPEG_MAGIC = b"\xff\xd8\xff"

def _ocr_image(
    data: bytes,
    mime: str,
    *,
    provider: str = "auto",
    model: str | None = None,
) -> tuple[str, str, str | None]:
    """OCR d'une image unique : API vision si demandée/configurée, sinon Tesseract local."""
    chosen = provider
    if chosen == "auto":
        chosen = "api" if model_api.capabilities()["vision_ocr"]["configured"] else "local"
    if chosen == "api":
        try:
            return model_api.vision_ocr(data, model=model, mime=mime), "api", None
        except model_api.ModelError as exc:
            if shutil.which("tesseract") is not None:
                return _local_ocr_image(data, mime), "local", exc.code
            raise DocumentRejected(503, f"OCR API indisponible ({exc.code}) et aucun OCR local.") from exc
    return _local_ocr_image(data, mime), "local", None

def _local_ocr_image(data: bytes, mime: str) -> str:
    suffix = ".png" if mime == "image/png" else ".jpg"
    with tempfile.TemporaryDirectory(prefix="haqqi-ocr-") as directory:
        image_path = Path(directory) / f"photo{suffix}"
        image_path.write_bytes(data)
        try:
            return _run_ocr(image_path)
        except subprocess.TimeoutExpired as exc:
            raise DocumentRejected(504, "OCR dépassé : l’image a mis trop de temps.") from exc

def validate_image(
    data: bytes,
    *,
    ocr_provider: str = "auto",
    ocr_model: str | None = None,
) -> ExtractedDocument:
    """Photo ou capture d'un courrier fictif : OCR de l'image, sans PDF."""
    if not data:
        raise DocumentRejected(422, "Le fichier est vide.")
    if len(data) > MAX_BYTES:
        raise DocumentRejected(413, "Le fichier dépasse 10 Mo.")
    if data.startswith(PNG_MAGIC):
        mime = "image/png"
    elif data.startswith(JPEG_MAGIC):
        mime = "image/jpeg"
    else:
        raise DocumentRejected(422, "Le fichier n’est ni un PDF, ni une image PNG ou JPEG valide.")
    text, engine, _fallback = _ocr_image(data, mime, provider=ocr_provider, model=ocr_model)
    text = text.strip()
    if not text:
        raise DocumentRejected(
            422,
            "Aucun texte lisible : l’OCR n’a rien reconnu. Vérifiez la qualité de la photo fictive.",
        )
    if len(text) > MAX_TEXT_CHARS:
        raise DocumentRejected(422, "Le texte reconnu est trop volumineux.")
    if FICTIONAL_MARKER not in text.upper():
        raise DocumentRejected(
            422,
            "Le document doit porter la mention DOCUMENT FICTIF pour cette démonstration.",
        )
    return ExtractedDocument(
        pages=[(1, text)],
        extraction="ocr",
        ocr_pages=(1,),
        ocr_engine=engine,
    )

def validate_pdf(
    data: bytes,
    *,
    ocr_provider: str = "auto",
    ocr_model: str | None = None,
) -> ExtractedDocument:
    if not data:
        raise DocumentRejected(422, "Le fichier est vide.")
    if len(data) > MAX_BYTES:
        raise DocumentRejected(413, "Le fichier dépasse 10 Mo.")
    if not data.startswith(b"%PDF-"):
        raise DocumentRejected(422, "Le fichier n’est pas un PDF valide.")

    try:
        reader = PdfReader(BytesIO(data), strict=False)
        if reader.is_encrypted:
            raise DocumentRejected(422, "Les PDF chiffrés ne sont pas acceptés.")
        page_count = len(reader.pages)
        if page_count == 0:
            raise DocumentRejected(422, "Le PDF ne contient aucune page.")
        if page_count > MAX_PAGES:
            raise DocumentRejected(422, "Le PDF dépasse 5 pages.")
        pages = [
            (number, (page.extract_text() or "").strip())
            for number, page in enumerate(reader.pages, start=1)
        ]
    except DocumentRejected:
        raise
    except Exception as exc:
        raise DocumentRejected(422, "Le PDF est illisible ou corrompu.") from exc

    empty_pages = [number for number, text in pages if not text]
    ocr_pages: tuple[int, ...] = ()
    ocr_engine: str | None = None
    if empty_pages:
        if len(empty_pages) > MAX_OCR_PAGES:
            raise DocumentRejected(422, "Le PDF dépasse 5 pages OCR.")
        recognized, engine, _fallback = _ocr_pdf_pages(
            data, empty_pages, provider=ocr_provider, model=ocr_model,
        )
        pages = [
            (number, recognized[number] if number in empty_pages else text)
            for number, text in pages
        ]
        ocr_pages = tuple(empty_pages)
        ocr_engine = engine

    full_text = "\n".join(text for _, text in pages)
    if len(full_text) > MAX_TEXT_CHARS:
        raise DocumentRejected(422, "Le texte du PDF est trop volumineux.")
    if not full_text.strip():
        raise DocumentRejected(
            422,
            "Aucun texte lisible : l’OCR n’a rien reconnu. Vérifiez la qualité du document fictif.",
        )
    if FICTIONAL_MARKER not in full_text.upper():
        raise DocumentRejected(
            422,
            "Le document doit porter la mention DOCUMENT FICTIF pour cette démonstration.",
        )
    extraction = "ocr" if len(ocr_pages) == len(pages) else "mixed" if ocr_pages else "text"
    return ExtractedDocument(
        pages=pages,
        extraction=extraction,
        ocr_pages=ocr_pages,
        ocr_engine=ocr_engine,
    )


def extract_fields(pages: list[tuple[int, str]], ocr_pages: tuple[int, ...] = ()) -> list[ExtractedField]:
    result: list[ExtractedField] = []
    for key, label, pattern in SPECS:
        values: list[str] = []
        lines: list[str] = []
        first_page: int | None = None
        for page_number, text in pages:
            for match in pattern.finditer(text):
                value = " ".join(match.group(1).split())
                if not value:
                    continue
                if value not in values:
                    values.append(value)
                excerpt_line = " ".join(match.group(0).split())
                if excerpt_line not in lines:
                    lines.append(excerpt_line)
                if first_page is None:
                    first_page = page_number

        if len(values) == 1:
            status, current = "found", values[0]
        elif len(values) > 1:
            status, current = "ambiguous", None
        else:
            status, current = "missing", None

        result.append(
            ExtractedField(
                key=key,
                label=label,
                extracted_values=values,
                current_value=current,
                status=status,
                page=first_page,
                excerpt=" | ".join(lines)[:500] if lines else None,
                source="ocr" if first_page in ocr_pages else "text",
            )
        )
    return result


def load_sample(sample_id: str) -> tuple[Path, str]:
    samples = {
        "complement": ("complement.pdf", "Courrier de pièces complémentaires"),
        "relance": ("relance.pdf", "Notification de suivi"),
        "ambigu": ("ambigu.pdf", "Courrier avec deux références"),
        "scan": ("scan.pdf", "Courrier scanné fictif — OCR"),
        "photo": ("photo-fictif.png", "Photo fictive d’un courrier — Fhemni"),
    }
    if sample_id not in samples:
        raise DocumentRejected(404, "Document fictif introuvable.")
    filename, _ = samples[sample_id]
    path = Path(__file__).parent / "data" / "samples" / filename
    return path, filename
