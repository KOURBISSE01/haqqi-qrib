from io import BytesIO
from pathlib import Path

from fastapi.testclient import TestClient
from pypdf import PdfWriter
import pytest

from app.case_routes import get_store
from app.case_store import CaseStore
from app.documents import DocumentRejected, validate_pdf
from app.main import app

SAMPLES = Path(__file__).resolve().parents[1] / "app" / "data" / "samples"


@pytest.fixture()
def client(tmp_path):
    store = CaseStore(tmp_path / "test.sqlite3")
    app.dependency_overrides[get_store] = lambda: store
    yield TestClient(app)
    app.dependency_overrides.clear()


def make_case(client):
    created = client.post("/cases/samples", json={"sample_id": "complement"})
    assert created.status_code == 201
    body = created.json()
    return body["id"], {"X-Case-Token": body["access_token"]}


def test_fictional_pdf_fields_and_provenance(client):
    case_id, headers = make_case(client)
    response = client.get(f"/cases/{case_id}", headers=headers)
    assert response.status_code == 200
    case = response.json()
    assert case["documents"][0]["filename"] == "complement.pdf"
    assert case["documents"][0]["page_count"] == 1
    fields = {field["key"]: field for field in case["fields"]}
    assert fields["reference"]["current_value"] == "DOS-2026-0142"
    assert fields["date_limite"]["current_value"] == "22 décembre 2026"
    assert fields["piece_demandee"]["current_value"] == "Copie du récépissé de dépôt"
    assert fields["reference"]["page"] == 1
    assert "Référence : DOS-2026-0142" in fields["reference"]["excerpt"]
    assert fields["reference"]["status"] == "found"


def test_ambiguous_reference_is_not_chosen(client):
    created = client.post("/cases/samples", json={"sample_id": "ambigu"}).json()
    case = client.get(f"/cases/{created['id']}", headers={"X-Case-Token": created["access_token"]}).json()
    reference = next(field for field in case["fields"] if field["key"] == "reference")
    assert reference["current_value"] is None
    assert reference["status"] == "ambiguous"
    assert reference["extracted_values"] == ["DOS-2026-0201", "DOS-2026-0202"]


def test_missing_piece_stays_missing(client):
    created = client.post("/cases/samples", json={"sample_id": "relance"}).json()
    case = client.get(f"/cases/{created['id']}", headers={"X-Case-Token": created["access_token"]}).json()
    piece = next(field for field in case["fields"] if field["key"] == "piece_demandee")
    assert piece["current_value"] is None
    assert piece["status"] == "missing"


def test_correction_preserves_extracted_value_and_attributes(client):
    case_id, headers = make_case(client)
    case = client.get(f"/cases/{case_id}", headers=headers).json()
    reference = next(field for field in case["fields"] if field["key"] == "reference")
    response = client.patch(
        f"/cases/{case_id}/fields/{reference['id']}",
        headers=headers,
        json={"value": "  DOS-2026-0143  "},
    )
    assert response.status_code == 200
    updated = next(field for field in response.json()["fields"] if field["key"] == "reference")
    assert updated["current_value"] == "DOS-2026-0143"
    assert updated["extracted_values"] == ["DOS-2026-0142"]
    assert updated["status"] == "corrected"
    assert updated["corrected_at"]


@pytest.mark.parametrize("method", ["get", "patch", "delete"])
def test_case_is_private_without_token_or_with_wrong_token(client, method):
    case_id, headers = make_case(client)
    field_id = client.get(f"/cases/{case_id}", headers=headers).json()["fields"][0]["id"]
    for extra in ({}, {"X-Case-Token": "wrong"}):
        url = f"/cases/{case_id}/fields/{field_id}" if method == "patch" else f"/cases/{case_id}"
        kwargs = {"headers": extra}
        if method == "patch":
            kwargs["json"] = {"value": "x"}
        response = getattr(client, method)(url, **kwargs)
        assert response.status_code == 404


def test_another_case_cannot_be_modified(client):
    first_id, first_headers = make_case(client)
    second_id, second_headers = make_case(client)
    first_field = client.get(f"/cases/{first_id}", headers=first_headers).json()["fields"][0]["id"]
    assert client.patch(
        f"/cases/{second_id}/fields/{first_field}",
        headers=second_headers,
        json={"value": "x"},
    ).status_code == 404
    assert client.patch(
        f"/cases/{first_id}/fields/{first_field}",
        headers=second_headers,
        json={"value": "x"},
    ).status_code == 404


def test_delete_removes_case(client):
    case_id, headers = make_case(client)
    assert client.delete(f"/cases/{case_id}", headers=headers).status_code == 204
    assert client.get(f"/cases/{case_id}", headers=headers).status_code == 404


def test_upload_is_disabled_for_public_demo(client):
    case_id, headers = make_case(client)
    response = client.post(
        f"/cases/{case_id}/documents",
        headers=headers,
        files={"file": ("relance.pdf", (SAMPLES / "relance.pdf").read_bytes(), "application/pdf")},
    )
    assert response.status_code == 403


def test_upload_rejects_bad_files_without_changing_case(client, monkeypatch):
    monkeypatch.setenv("HAQQI_TEAM_UPLOAD", "1")
    case_id, headers = make_case(client)
    bad = [
        (b"not a pdf", 422, "document.pdf"),
        (b"%PDF-1.4\n" + b"0" * (10 * 1024 * 1024 + 1), 413, "document.pdf"),
    ]
    for data, status, name in bad:
        response = client.post(
            f"/cases/{case_id}/documents",
            headers=headers,
            files={"file": (name, data, "application/pdf")},
        )
        assert response.status_code == status
    case = client.get(f"/cases/{case_id}", headers=headers).json()
    assert len(case["documents"]) == 1


def test_uploaded_fictional_pdf_is_extracted(client, monkeypatch):
    monkeypatch.setenv("HAQQI_TEAM_UPLOAD", "1")
    case_id, headers = make_case(client)
    response = client.post(
        f"/cases/{case_id}/documents",
        headers=headers,
        files={"file": ("../../../autre.pdf", (SAMPLES / "relance.pdf").read_bytes(), "application/pdf")},
    )
    assert response.status_code == 201
    case = response.json()
    assert len(case["documents"]) == 2
    assert {document["filename"] for document in case["documents"]} == {"complement.pdf", "autre.pdf"}
    second_document = next(doc for doc in case["documents"] if doc["filename"] == "autre.pdf")
    second_fields = [field for field in case["fields"] if field["document_id"] == second_document["id"]]
    assert any(field["key"] == "piece_demandee" and field["status"] == "missing" for field in second_fields)


def test_pdf_without_fictional_marker_is_rejected():
    writer = PdfWriter()
    writer.add_blank_page(width=200, height=200)
    buffer = BytesIO()
    writer.write(buffer)
    with pytest.raises(DocumentRejected) as error:
        validate_pdf(buffer.getvalue())
    assert error.value.status_code == 422


def test_blank_pdf_and_too_many_pages():
    writer = PdfWriter()
    for _ in range(6):
        writer.add_blank_page(width=200, height=200)
    buffer = BytesIO()
    writer.write(buffer)
    with pytest.raises(DocumentRejected) as error:
        validate_pdf(buffer.getvalue())
    assert error.value.status_code == 422


def test_non_fictional_sample_id_is_rejected(client):
    assert client.post("/cases/samples", json={"sample_id": "../services"}).status_code == 404
