from fastapi.testclient import TestClient

from app.case_routes import get_store
from app.case_store import CaseStore
from app.main import app


def make_client(tmp_path):
    store = CaseStore(tmp_path / "photo.sqlite3")
    app.dependency_overrides[get_store] = lambda: store
    return TestClient(app)


def test_photo_sample_is_ocr_extracted(tmp_path):
    client = make_client(tmp_path)
    try:
        samples = client.get("/cases/samples").json()
        assert any(sample["id"] == "photo" and sample["filename"].endswith(".png") for sample in samples)
        created = client.post("/cases/samples", json={"sample_id": "photo"})
        assert created.status_code == 201
        body = created.json()
        case = client.get(f"/cases/{body['id']}", headers={"X-Case-Token": body["access_token"]}).json()
        document = case["documents"][0]
        assert document["extraction"] == "ocr"
        assert document["ocr_engine"] in {"api", "local"}
        fields = {field["key"]: field for field in case["fields"]}
        assert fields["reference"]["current_value"] == "DOS-2026-0142"
        assert fields["date_limite"]["current_value"] == "22 décembre 2026"
        assert fields["piece_demandee"]["status"] == "found"
        assert all(field["source"] == "ocr" for field in case["fields"])
    finally:
        app.dependency_overrides.clear()
