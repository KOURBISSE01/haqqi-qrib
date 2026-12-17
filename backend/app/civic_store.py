import json
import secrets
import sqlite3
from pathlib import Path

from .case_store import hash_token
from .civic_models import CommunityActionOut, ProposalOut, ShareOut, iso_now

SCHEMA = """
CREATE TABLE IF NOT EXISTS shares (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    mediator_id TEXT NOT NULL,
    field_ids_json TEXT NOT NULL,
    token_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    revoked_at TEXT
);
CREATE TABLE IF NOT EXISTS review_notes (
    id TEXT PRIMARY KEY,
    share_id TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    author TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS participants (
    id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS proposals (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    zone TEXT NOT NULL,
    status TEXT NOT NULL,
    author_participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    reviewed_at TEXT,
    review_note TEXT
);
CREATE TABLE IF NOT EXISTS proposal_supports (
    proposal_id TEXT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    PRIMARY KEY (proposal_id, participant_id)
);
CREATE TABLE IF NOT EXISTS community_actions (
    id TEXT PRIMARY KEY,
    proposal_id TEXT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    owner TEXT NOT NULL,
    due_date TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS community_action_events (
    id TEXT PRIMARY KEY,
    action_id TEXT NOT NULL REFERENCES community_actions(id) ON DELETE CASCADE,
    status TEXT NOT NULL,
    note TEXT NOT NULL,
    evidence TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);
"""


class CivicStore:
    def __init__(self, db_path: str | Path):
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as connection:
            connection.executescript(SCHEMA)

    def _connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(self.db_path, timeout=10)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        connection.execute("PRAGMA journal_mode = WAL")
        connection.execute("PRAGMA secure_delete = ON")
        return connection

    def create_share(self, case_id: str, mediator_id: str, field_ids: list[str]) -> ShareOut:
        share_id = secrets.token_urlsafe(12)
        token = secrets.token_urlsafe(24)
        with self._connect() as connection:
            connection.execute(
                "INSERT INTO shares(id, case_id, mediator_id, field_ids_json, token_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                (share_id, case_id, mediator_id, json.dumps(field_ids), hash_token(token), iso_now()),
            )
        return ShareOut(
            id=share_id, mediator_id=mediator_id, mediator_name="",
            field_ids=field_ids, created_at=iso_now(), revoked_at=None, share_token=token,
        )

    def authorize_share(self, share_id: str, token: str | None) -> sqlite3.Row | None:
        if not token:
            return None
        with self._connect() as connection:
            row = connection.execute(
                "SELECT * FROM shares WHERE id = ? AND revoked_at IS NULL", (share_id,)
            ).fetchone()
        if row is None or not secrets.compare_digest(row["token_hash"], hash_token(token)):
            return None
        return row

    def list_shares(self, case_id: str) -> list[sqlite3.Row]:
        with self._connect() as connection:
            return connection.execute(
                "SELECT * FROM shares WHERE case_id = ? ORDER BY created_at", (case_id,)
            ).fetchall()

    def revoke_share(self, case_id: str, share_id: str) -> bool:
        with self._connect() as connection:
            cursor = connection.execute(
                "UPDATE shares SET revoked_at = ? WHERE id = ? AND case_id = ? AND revoked_at IS NULL",
                (iso_now(), share_id, case_id),
            )
        return cursor.rowcount == 1

    def add_note(self, share_id: str, body: str) -> None:
        with self._connect() as connection:
            connection.execute(
                "INSERT INTO review_notes(id, share_id, body, author, created_at) VALUES (?, ?, ?, ?, ?)",
                (secrets.token_urlsafe(12), share_id, body, "relais fictif", iso_now()),
            )

    def list_notes(self, share_id: str) -> list[dict]:
        with self._connect() as connection:
            rows = connection.execute(
                "SELECT id, body, author, created_at FROM review_notes WHERE share_id = ? ORDER BY created_at",
                (share_id,),
            ).fetchall()
        return [dict(row) for row in rows]

    def create_participant(self) -> tuple[str, str]:
        participant_id = secrets.token_urlsafe(12)
        token = secrets.token_urlsafe(32)
        with self._connect() as connection:
            connection.execute(
                "INSERT INTO participants(id, token_hash, created_at) VALUES (?, ?, ?)",
                (participant_id, hash_token(token), iso_now()),
            )
        return participant_id, token

    def authorize_participant(self, participant_id: str, token: str | None) -> bool:
        if not token:
            return False
        with self._connect() as connection:
            row = connection.execute(
                "SELECT token_hash FROM participants WHERE id = ?", (participant_id,)
            ).fetchone()
        return bool(row) and secrets.compare_digest(row["token_hash"], hash_token(token))

    def create_proposal(self, participant_id: str, title: str, body: str, zone: str) -> ProposalOut:
        proposal_id = secrets.token_urlsafe(12)
        with self._connect() as connection:
            connection.execute(
                "INSERT INTO proposals(id, title, body, zone, status, author_participant_id, created_at) VALUES (?, ?, ?, ?, 'pending', ?, ?)",
                (proposal_id, title, body, zone, participant_id, iso_now()),
            )
        return self._get_proposal(proposal_id, participant_id)  # type: ignore[return-value]

    def _proposal_row(self, proposal_id: str) -> sqlite3.Row | None:
        with self._connect() as connection:
            return connection.execute(
                "SELECT p.*, (SELECT COUNT(*) FROM proposal_supports s WHERE s.proposal_id = p.id) AS support_count FROM proposals p WHERE p.id = ?",
                (proposal_id,),
            ).fetchone()

    def _proposal_from_row(self, row: sqlite3.Row, viewer: str | None = None) -> ProposalOut:
        supported = False
        if viewer:
            with self._connect() as connection:
                supported = connection.execute(
                    "SELECT 1 FROM proposal_supports WHERE proposal_id = ? AND participant_id = ?",
                    (row["id"], viewer),
                ).fetchone() is not None
        return ProposalOut(
            id=row["id"], title=row["title"], body=row["body"], zone=row["zone"],
            status=row["status"], created_at=row["created_at"],
            reviewed_at=row["reviewed_at"], review_note=row["review_note"],
            support_count=row["support_count"], supported_by_me=supported,
        )

    def _get_proposal(self, proposal_id: str, viewer: str | None = None) -> ProposalOut | None:
        row = self._proposal_row(proposal_id)
        return self._proposal_from_row(row, viewer) if row else None

    def list_proposals(self, include_pending: bool, viewer: str | None = None) -> list[ProposalOut]:
        with self._connect() as connection:
            if include_pending:
                rows = connection.execute(
                    "SELECT p.*, (SELECT COUNT(*) FROM proposal_supports s WHERE s.proposal_id = p.id) AS support_count FROM proposals p WHERE p.status != 'retracted' ORDER BY p.created_at DESC"
                ).fetchall()
            else:
                rows = connection.execute(
                    "SELECT p.*, (SELECT COUNT(*) FROM proposal_supports s WHERE s.proposal_id = p.id) AS support_count FROM proposals p WHERE p.status = 'published' ORDER BY p.created_at DESC"
                ).fetchall()
        return [self._proposal_from_row(row, viewer) for row in rows]

    def review_proposal(self, proposal_id: str, decision: str, note: str) -> ProposalOut | None:
        with self._connect() as connection:
            cursor = connection.execute(
                "UPDATE proposals SET status = ?, reviewed_at = ?, review_note = ? WHERE id = ? AND status = 'pending'",
                (decision, iso_now(), note, proposal_id),
            )
        return self._get_proposal(proposal_id) if cursor.rowcount == 1 else None

    def retract_proposal(self, proposal_id: str, participant_id: str) -> bool:
        with self._connect() as connection:
            cursor = connection.execute(
                "UPDATE proposals SET status = 'retracted', reviewed_at = ? WHERE id = ? AND author_participant_id = ?",
                (iso_now(), proposal_id, participant_id),
            )
        return cursor.rowcount == 1

    def support(self, proposal_id: str, participant_id: str) -> bool:
        with self._connect() as connection:
            proposal = connection.execute("SELECT status FROM proposals WHERE id = ?", (proposal_id,)).fetchone()
            if proposal is None or proposal["status"] != "published":
                return False
            connection.execute(
                "INSERT OR IGNORE INTO proposal_supports(proposal_id, participant_id, created_at) VALUES (?, ?, ?)",
                (proposal_id, participant_id, iso_now()),
            )
        return True

    def unsupport(self, proposal_id: str, participant_id: str) -> bool:
        with self._connect() as connection:
            connection.execute(
                "DELETE FROM proposal_supports WHERE proposal_id = ? AND participant_id = ?",
                (proposal_id, participant_id),
            )
        return True

    def create_action(self, proposal_id: str, title: str, owner: str, due_date: str) -> CommunityActionOut:
        action_id = secrets.token_urlsafe(12)
        with self._connect() as connection:
            connection.execute(
                "INSERT INTO community_actions(id, proposal_id, title, owner, due_date, status, created_at) VALUES (?, ?, ?, ?, ?, 'planned', ?)",
                (action_id, proposal_id, title, owner, due_date, iso_now()),
            )
            connection.execute(
                "INSERT INTO community_action_events(id, action_id, status, note, evidence, created_at) VALUES (?, ?, 'planned', ?, '', ?)",
                (secrets.token_urlsafe(12), action_id, "Action créée", iso_now()),
            )
        return self._action(action_id)  # type: ignore[return-value]

    def _action(self, action_id: str) -> CommunityActionOut | None:
        with self._connect() as connection:
            row = connection.execute("SELECT * FROM community_actions WHERE id = ?", (action_id,)).fetchone()
            if row is None:
                return None
            events = connection.execute(
                "SELECT status, note, evidence, created_at FROM community_action_events WHERE action_id = ? ORDER BY created_at, rowid",
                (action_id,),
            ).fetchall()
        return CommunityActionOut(
            id=row["id"], proposal_id=row["proposal_id"], title=row["title"],
            owner=row["owner"], due_date=row["due_date"], status=row["status"],
            created_at=row["created_at"], events=[dict(event) for event in events],
        )

    def list_actions(self, proposal_id: str) -> list[CommunityActionOut]:
        with self._connect() as connection:
            rows = connection.execute(
                "SELECT id FROM community_actions WHERE proposal_id = ? ORDER BY created_at", (proposal_id,)
            ).fetchall()
        return [action for row in rows if (action := self._action(row["id"])) is not None]

    def add_action_event(self, action_id: str, status: str, note: str, evidence: str) -> CommunityActionOut | None:
        with self._connect() as connection:
            cursor = connection.execute(
                "UPDATE community_actions SET status = ? WHERE id = ?", (status, action_id)
            )
            if cursor.rowcount != 1:
                return None
            connection.execute(
                "INSERT INTO community_action_events(id, action_id, status, note, evidence, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                (secrets.token_urlsafe(12), action_id, status, note, evidence, iso_now()),
            )
        return self._action(action_id)
