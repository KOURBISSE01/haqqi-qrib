from pathlib import Path

from fastapi.testclient import TestClient
import pytest

from app.main import app


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("HAQQI_DB_PATH", str(tmp_path / "civic.sqlite3"))
    monkeypatch.setenv("HAQQI_MODERATOR_TOKEN", "test-moderator")
    return TestClient(app)


def make_case(client, sample="complement"):
    created = client.post("/cases/samples", json={"sample_id": sample})
    assert created.status_code == 201
    body = created.json()
    return body["id"], {"X-Case-Token": body["access_token"]}


def make_participant(client):
    created = client.post("/participants")
    assert created.status_code == 201
    body = created.json()
    return body["id"], {"X-Participant-Id": body["id"], "X-Participant-Token": body["token"]}


def test_plan_uses_confirmed_fields_and_keeps_draft_untransmitted(client):
    case_id, headers = make_case(client)
    response = client.get(f"/cases/{case_id}/plan", headers=headers)
    assert response.status_code == 200
    plan = response.json()
    assert "DOS-2026-0142" in plan["explanation"]["text"]["fr"]
    assert "22 décembre 2026" in plan["explanation"]["text"]["fr"]
    assert plan["explanation"]["basis"]
    assert plan["explanation"]["reservations"] == []
    assert "NON TRANSMIS" in plan["draft"]
    assert "aucun dépôt officiel" in plan["draft_notice"]
    assert any("récépissé" in item["text"]["fr"] for item in plan["checklist"])


def test_plan_abstains_on_ambiguous_reference(client):
    case_id, headers = make_case(client, "ambigu")
    plan = client.get(f"/cases/{case_id}/plan", headers=headers).json()
    assert plan["explanation"]["reservations"]
    assert "DOS-2026-0201" not in plan["explanation"]["text"]["fr"]
    assert any(item["field_key"] == "reference" for item in plan["checklist"])
    assert "DOS-2026-0201" in plan["explanation"]["reservations"][0]["fr"]


def test_plan_reflects_correction(client):
    case_id, headers = make_case(client, "ambigu")
    case = client.get(f"/cases/{case_id}", headers=headers).json()
    reference = next(field for field in case["fields"] if field["key"] == "reference")
    client.patch(
        f"/cases/{case_id}/fields/{reference['id']}",
        headers=headers,
        json={"value": "DOS-2026-0203"},
    )
    plan = client.get(f"/cases/{case_id}/plan", headers=headers).json()
    assert "DOS-2026-0203" in plan["explanation"]["text"]["fr"]
    assert plan["explanation"]["reservations"] == []


def test_share_requires_owner_and_valid_fields(client):
    case_id, headers = make_case(client)
    case = client.get(f"/cases/{case_id}", headers=headers).json()
    field_ids = [field["id"] for field in case["fields"][:2]]
    response = client.post(
        f"/cases/{case_id}/shares",
        headers=headers,
        json={"mediator_id": "relais-bms", "field_ids": field_ids},
    )
    assert response.status_code == 201
    share = response.json()
    assert share["share_token"]
    assert share["mediator_name"] == "Relais fictif Ben M’Sik"

    assert client.post(
        f"/cases/{case_id}/shares",
        headers=headers,
        json={"mediator_id": "relais-bms", "field_ids": ["inconnu"]},
    ).status_code == 422
    assert client.post(
        f"/cases/{case_id}/shares",
        headers={"X-Case-Token": "mauvais"},
        json={"mediator_id": "relais-bms", "field_ids": field_ids},
    ).status_code == 404


def test_share_revocation_and_field_scope(client):
    case_id, headers = make_case(client)
    case = client.get(f"/cases/{case_id}", headers=headers).json()
    allowed = case["fields"][0]
    share = client.post(
        f"/cases/{case_id}/shares",
        headers=headers,
        json={"mediator_id": "relais-hay", "field_ids": [allowed["id"]]},
    ).json()
    share_headers = {"X-Share-Token": share["share_token"]}
    response = client.get(f"/shares/{share['id']}", headers=share_headers)
    assert response.status_code == 200
    shared = response.json()
    assert [field["id"] for field in shared["fields"]] == [allowed["id"]]
    assert shared["documents"]

    assert client.get(f"/shares/{share['id']}").status_code == 404
    assert client.post(
        f"/shares/{share['id']}/notes",
        headers=share_headers,
        json={"body": "Vérifier la référence avec le service compétent."},
    ).status_code == 201
    assert client.get(f"/shares/{share['id']}", headers=share_headers).json()["notes"][0]["author"] == "relais fictif"

    assert client.delete(f"/cases/{case_id}/shares/{share['id']}", headers=headers).status_code == 204
    assert client.get(f"/shares/{share['id']}", headers=share_headers).status_code == 404
    assert client.get(f"/cases/{case_id}/shares", headers=headers).json()[0]["revoked_at"]


def test_proposal_is_private_until_moderated(client):
    participant, headers = make_participant(client)
    response = client.post(
        "/proposals",
        headers=headers,
        json={"title": "Atelier d’aide aux démarches", "body": "Organiser un atelier pour comprendre les courriers administratifs.", "zone": "Ben M’Sik", "consent": True},
    )
    assert response.status_code == 201
    proposal = response.json()
    assert proposal["status"] == "pending"
    assert client.get("/proposals").json() == []
    assert client.post("/proposals", headers=headers, json={"title": "Atelier public", "body": "Texte suffisamment long pour être proposé.", "zone": "Ben M’Sik", "consent": True}).status_code == 201
    assert client.post(
        "/proposals",
        headers=headers,
        json={"title": "Données personnelles", "body": "Voici mon numéro de téléphone et mon adresse exacte pour le quartier.", "zone": "Ben M’Sik", "consent": True},
    ).status_code == 422
    assert client.post(
        "/proposals",
        headers=headers,
        json={"title": "Sans accord", "body": "Texte suffisamment long sans consentement.", "zone": "Ben M’Sik", "consent": False},
    ).status_code == 422

    moderator = {"X-Moderator-Token": "test-moderator"}
    assert client.post(f"/proposals/{proposal['id']}/review", json={"decision": "published", "note": ""}).status_code == 403
    published = client.post(
        f"/proposals/{proposal['id']}/review", headers=moderator, json={"decision": "published", "note": "Texte public vérifié"}
    )
    assert published.status_code == 200
    assert published.json()["status"] == "published"
    assert len(client.get("/proposals").json()) == 1


def test_support_is_idempotent_and_retractable(client):
    participant, headers = make_participant(client)
    proposal = client.post(
        "/proposals", headers=headers,
        json={"title": "Atelier de quartier", "body": "Organiser un atelier pour comprendre les démarches.", "zone": "Hay Mohammadi", "consent": True},
    ).json()
    moderator = {"X-Moderator-Token": "test-moderator"}
    client.post(f"/proposals/{proposal['id']}/review", headers=moderator, json={"decision": "published", "note": ""})
    first = client.put(f"/proposals/{proposal['id']}/support", headers=headers)
    second = client.put(f"/proposals/{proposal['id']}/support", headers=headers)
    assert first.json()["support_count"] == 1
    assert second.json()["support_count"] == 1
    assert client.put(f"/proposals/{proposal['id']}/support", headers={"X-Participant-Token": "mauvais"}).status_code == 404
    assert client.delete(f"/proposals/{proposal['id']}/support", headers=headers).json()["support_count"] == 0


def test_author_retracts_proposal_and_others_cannot(client):
    participant, headers = make_participant(client)
    other, other_headers = make_participant(client)
    proposal = client.post(
        "/proposals", headers=headers,
        json={"title": "Proposition à retirer", "body": "Texte public suffisamment long pour la proposition.", "zone": "Sidi Moumen", "consent": True},
    ).json()
    assert client.delete(f"/proposals/{proposal['id']}", headers=other_headers).status_code == 404
    assert client.delete(f"/proposals/{proposal['id']}", headers=headers).status_code == 204
    assert client.get("/proposals").json() == []


def test_community_action_requires_evidence_for_done(client):
    participant, headers = make_participant(client)
    proposal = client.post(
        "/proposals", headers=headers,
        json={"title": "Atelier d’orientation", "body": "Organiser un atelier de quartier pour préparer les démarches.", "zone": "Ben M’Sik", "consent": True},
    ).json()
    moderator = {"X-Moderator-Token": "test-moderator"}
    client.post(f"/proposals/{proposal['id']}/review", headers=moderator, json={"decision": "published", "note": ""})
    action = client.post(
        f"/proposals/{proposal['id']}/actions", headers=moderator,
        json={"proposal_id": proposal["id"], "title": "Préparer la salle", "owner": "Coordinatrice fictive", "due_date": "2026-12-20"},
    )
    assert action.status_code == 201
    action_id = action.json()["id"]
    assert client.post(
        f"/actions/{action_id}/events", headers=moderator,
        json={"status": "done", "note": "Atelier réalisé", "evidence": ""},
    ).status_code == 422
    updated = client.post(
        f"/actions/{action_id}/events", headers=moderator,
        json={"status": "done", "note": "Atelier réalisé", "evidence": "Compte rendu fictif n° 1"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "done"
    assert updated.json()["events"][-1]["evidence"] == "Compte rendu fictif n° 1"
