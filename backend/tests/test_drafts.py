from fastapi.testclient import TestClient
import pytest

from app.main import app


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("HAQQI_DB_PATH", str(tmp_path / "drafts.sqlite3"))
    return TestClient(app)


def make_case(client):
    created = client.post("/cases/samples", json={"sample_id": "complement"})
    assert created.status_code == 201
    body = created.json()
    return body["id"], {"X-Case-Token": body["access_token"]}


def test_draft_roundtrip_and_initial_state(client):
    case_id, headers = make_case(client)
    initial = client.get(f"/cases/{case_id}/draft", headers=headers)
    assert initial.status_code == 200
    assert initial.json() == {"case_id": case_id, "text": None, "revision": 0, "updated_at": None}

    saved = client.put(
        f"/cases/{case_id}/draft",
        headers={**headers, "Idempotency-Key": "key-1"},
        json={"text": "BROUILLON — modifié hors ligne", "base_revision": 0},
    )
    assert saved.status_code == 200
    assert saved.json()["revision"] == 1
    assert client.get(f"/cases/{case_id}/draft", headers=headers).json()["text"] == "BROUILLON — modifié hors ligne"


def test_draft_save_is_idempotent_for_same_key_and_payload(client):
    case_id, headers = make_case(client)
    payload = {"text": "Contenu", "base_revision": 0}
    first = client.put(f"/cases/{case_id}/draft", headers={**headers, "Idempotency-Key": "same"}, json=payload)
    replay = client.put(f"/cases/{case_id}/draft", headers={**headers, "Idempotency-Key": "same"}, json=payload)
    assert first.status_code == 200 and replay.status_code == 200
    assert replay.json()["revision"] == 1
    assert replay.json()["updated_at"] == first.json()["updated_at"]


def test_draft_rejects_stale_revision_and_key_reuse_with_other_content(client):
    case_id, headers = make_case(client)
    assert client.put(
        f"/cases/{case_id}/draft", headers={**headers, "Idempotency-Key": "k1"},
        json={"text": "A", "base_revision": 0},
    ).status_code == 200
    stale = client.put(
        f"/cases/{case_id}/draft", headers={**headers, "Idempotency-Key": "k2"},
        json={"text": "B", "base_revision": 0},
    )
    assert stale.status_code == 409
    assert stale.json()["detail"] == "draft_conflict"
    reused = client.put(
        f"/cases/{case_id}/draft", headers={**headers, "Idempotency-Key": "k1"},
        json={"text": "C", "base_revision": 0},
    )
    assert reused.status_code == 409
    assert client.get(f"/cases/{case_id}/draft", headers=headers).json()["text"] == "A"


def test_draft_requires_token_and_idempotency_key_and_is_deleted_with_case(client):
    case_id, headers = make_case(client)
    assert client.get(f"/cases/{case_id}/draft").status_code == 404
    assert client.put(
        f"/cases/{case_id}/draft", headers=headers,
        json={"text": "A", "base_revision": 0},
    ).status_code == 422
    assert client.put(
        f"/cases/{case_id}/draft", headers={**headers, "Idempotency-Key": "k1"},
        json={"text": "A", "base_revision": 0},
    ).status_code == 200
    assert client.delete(f"/cases/{case_id}", headers=headers).status_code == 204
    assert client.get(f"/cases/{case_id}/draft", headers=headers).status_code == 404
