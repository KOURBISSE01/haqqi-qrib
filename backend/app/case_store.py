import hashlib
import hmac
import json
import secrets
import sqlite3
from pathlib import Path

from .case_models import CaseOut, DocumentOut, DraftOut, FieldOut, now_iso
from .documents import ExtractedField

SCHEMA = """
CREATE TABLE IF NOT EXISTS cases (
    id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    filename TEXT NOT NULL,
    page_count INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    extraction TEXT NOT NULL DEFAULT 'text',
    ocr_pages_json TEXT NOT NULL DEFAULT '[]',
    ocr_engine TEXT
);
CREATE TABLE IF NOT EXISTS fields (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    label_json TEXT NOT NULL,
    extracted_values_json TEXT NOT NULL,
    current_value TEXT,
    status TEXT NOT NULL,
    page INTEGER,
    excerpt TEXT,
    corrected_at TEXT,
    source TEXT NOT NULL DEFAULT 'text'
);
CREATE INDEX IF NOT EXISTS idx_fields_case ON fields(case_id);
CREATE INDEX IF NOT EXISTS idx_documents_case ON documents(case_id);
CREATE TABLE IF NOT EXISTS case_drafts (
    case_id TEXT PRIMARY KEY REFERENCES cases(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    revision INTEGER NOT NULL,
    updated_at TEXT NOT NULL,
    last_idempotency_key TEXT,
    last_request_hash TEXT,
    last_response_json TEXT
);
"""


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class CaseStore:
    def __init__(self, db_path: str | Path):
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as connection:
            connection.executescript(SCHEMA)
            self._migrate(connection)

    def _connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(self.db_path, timeout=10)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        connection.execute("PRAGMA journal_mode = WAL")
        connection.execute("PRAGMA secure_delete = ON")
        return connection

    def _migrate(self, connection: sqlite3.Connection) -> None:
        document_columns = {
            row["name"] for row in connection.execute("PRAGMA table_info(documents)")
        }
        if "extraction" not in document_columns:
            connection.execute(
                "ALTER TABLE documents ADD COLUMN extraction TEXT NOT NULL DEFAULT 'text'"
            )
        if "ocr_pages_json" not in document_columns:
            connection.execute(
                "ALTER TABLE documents ADD COLUMN ocr_pages_json TEXT NOT NULL DEFAULT '[]'"
            )
        if "ocr_engine" not in document_columns:
            connection.execute(
                "ALTER TABLE documents ADD COLUMN ocr_engine TEXT"
            )
        field_columns = {
            row["name"] for row in connection.execute("PRAGMA table_info(fields)")
        }
        if "source" not in field_columns:
            connection.execute(
                "ALTER TABLE fields ADD COLUMN source TEXT NOT NULL DEFAULT 'text'"
            )

    def create_case(self) -> tuple[str, str]:
        case_id = secrets.token_urlsafe(12)
        token = secrets.token_urlsafe(32)
        with self._connect() as connection:
            connection.execute(
                "INSERT INTO cases(id, token_hash, created_at) VALUES (?, ?, ?)",
                (case_id, hash_token(token), now_iso()),
            )
        return case_id, token

    def authorize(self, case_id: str, token: str | None) -> bool:
        if not token:
            return False
        with self._connect() as connection:
            row = connection.execute(
                "SELECT token_hash FROM cases WHERE id = ?", (case_id,)
            ).fetchone()
        return bool(row) and hmac.compare_digest(row["token_hash"], hash_token(token))

    def add_document(
        self,
        case_id: str,
        filename: str,
        page_count: int,
        fields: list[ExtractedField],
        extraction: str = "text",
        ocr_pages: tuple[int, ...] = (),
        ocr_engine: str | None = None,
    ) -> None:
        document_id = secrets.token_urlsafe(12)
        with self._connect() as connection:
            connection.execute(
                """INSERT INTO documents(
                    id, case_id, filename, page_count, created_at, extraction, ocr_pages_json, ocr_engine
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    document_id,
                    case_id,
                    filename,
                    page_count,
                    now_iso(),
                    extraction,
                    json.dumps(list(ocr_pages)),
                    ocr_engine,
                ),
            )
            connection.executemany(
                """INSERT INTO fields(
                    id, case_id, document_id, key, label_json, extracted_values_json,
                    current_value, status, page, excerpt, source
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                [
                    (
                        secrets.token_urlsafe(12),
                        case_id,
                        document_id,
                        field.key,
                        json.dumps(field.label, ensure_ascii=False),
                        json.dumps(field.extracted_values, ensure_ascii=False),
                        field.current_value,
                        field.status,
                        field.page,
                        field.excerpt,
                        field.source,
                    )
                    for field in fields
                ],
            )

    def get_case(self, case_id: str) -> CaseOut | None:
        with self._connect() as connection:
            case_row = connection.execute(
                "SELECT id, created_at FROM cases WHERE id = ?", (case_id,)
            ).fetchone()
            if case_row is None:
                return None
            documents = connection.execute(
                """SELECT id, filename, page_count, created_at, extraction, ocr_pages_json, ocr_engine
                FROM documents WHERE case_id = ? ORDER BY created_at, id""",
                (case_id,),
            ).fetchall()
            fields = connection.execute(
                "SELECT * FROM fields WHERE case_id = ? ORDER BY document_id, rowid",
                (case_id,),
            ).fetchall()
        return CaseOut(
            id=case_row["id"],
            created_at=case_row["created_at"],
            documents=[
                DocumentOut(
                    id=row["id"],
                    filename=row["filename"],
                    page_count=row["page_count"],
                    created_at=row["created_at"],
                    extraction=row["extraction"],
                    ocr_pages=json.loads(row["ocr_pages_json"]),
                    ocr_engine=row["ocr_engine"],
                )
                for row in documents
            ],
            fields=[
                FieldOut(
                    id=row["id"],
                    document_id=row["document_id"],
                    key=row["key"],
                    label=json.loads(row["label_json"]),
                    extracted_values=json.loads(row["extracted_values_json"]),
                    current_value=row["current_value"],
                    status=row["status"],
                    page=row["page"],
                    excerpt=row["excerpt"],
                    corrected_at=row["corrected_at"],
                    source=row["source"],
                )
                for row in fields
            ],
        )

    def correct_field(self, case_id: str, field_id: str, value: str) -> bool:
        with self._connect() as connection:
            cursor = connection.execute(
                """UPDATE fields
                SET current_value = ?, status = 'corrected', corrected_at = ?
                WHERE id = ? AND case_id = ?""",
                (value, now_iso(), field_id, case_id),
            )
        return cursor.rowcount == 1

    def delete_case(self, case_id: str) -> bool:
        with self._connect() as connection:
            cursor = connection.execute("DELETE FROM cases WHERE id = ?", (case_id,))
        return cursor.rowcount == 1

    def get_draft(self, case_id: str) -> DraftOut | None:
        with self._connect() as connection:
            row = connection.execute(
                "SELECT case_id, text, revision, updated_at FROM case_drafts WHERE case_id = ?",
                (case_id,),
            ).fetchone()
        if row is None:
            return None
        return DraftOut(
            case_id=row["case_id"],
            text=row["text"],
            revision=row["revision"],
            updated_at=row["updated_at"],
        )

    def save_draft(
        self,
        case_id: str,
        text: str,
        base_revision: int,
        idempotency_key: str,
    ) -> tuple[str, DraftOut | None]:
        request_hash = hashlib.sha256(
            f"{base_revision}\n{text}".encode("utf-8")
        ).hexdigest()
        with self._connect() as connection:
            row = connection.execute(
                "SELECT * FROM case_drafts WHERE case_id = ?",
                (case_id,),
            ).fetchone()
            if row is not None and row["last_idempotency_key"] == idempotency_key:
                if row["last_request_hash"] == request_hash and row["last_response_json"]:
                    return "replayed", DraftOut.model_validate_json(row["last_response_json"])
                return "idempotency_conflict", None
            current_revision = row["revision"] if row is not None else 0
            if base_revision != current_revision:
                return "conflict", None
            new_revision = current_revision + 1
            updated_at = now_iso()
            draft = DraftOut(
                case_id=case_id,
                text=text,
                revision=new_revision,
                updated_at=updated_at,
            )
            payload = draft.model_dump_json()
            if row is None:
                connection.execute(
                    """INSERT INTO case_drafts(
                        case_id, text, revision, updated_at,
                        last_idempotency_key, last_request_hash, last_response_json
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)""",
                    (case_id, text, new_revision, updated_at, idempotency_key, request_hash, payload),
                )
            else:
                connection.execute(
                    """UPDATE case_drafts
                    SET text = ?, revision = ?, updated_at = ?,
                        last_idempotency_key = ?, last_request_hash = ?, last_response_json = ?
                    WHERE case_id = ?""",
                    (text, new_revision, updated_at, idempotency_key, request_hash, payload, case_id),
                )
        return "saved", draft
