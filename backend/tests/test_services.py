from fastapi.testclient import TestClient
import pytest

from app.main import app

client = TestClient(app)


def test_catalog_and_detail_keep_sources():
    services = client.get("/services").json()
    assert {service["id"] for service in services} == {
        "rnp-inscription", "amo-tadamon", "cnss-reclamation",
        "asd-demande", "rsu-inscription", "chikaya-national",
        "permis-conduire", "cnss-salarie", "amo-salarie",
        "cnie-demande", "extrait-naissance", "logement-social",
        "cnss-tar", "eau-electricite",
    }
    for service in services:
        response = client.get(f"/services/{service['id']}")
        assert response.status_code == 200
        detail = response.json()
        sources = {source["id"]: source for source in detail["sources"]}
        for step in detail["steps"]:
            source = sources[step["source_id"]]
            assert source["url"].startswith("https://")
            assert source["excerpt"] and source["checked_on"]
    rnp = client.get("/services/rnp-inscription").json()
    assert "facultative" in rnp["steps"][0]["text"]["fr"]


@pytest.mark.parametrize(("query", "expected"), [
    ("  IDENTITE  ", ["rnp-inscription", "cnie-demande"]),
    ("identité", ["rnp-inscription", "cnie-demande"]),
    ("تضامن", ["amo-tadamon", "cnss-tar"]),
    ("aide sociale", ["asd-demande"]),
    ("registre social", ["rsu-inscription"]),
    ("permis", ["permis-conduire"]),
    ("zzzinexistant", []),
])
def test_search_normalization_and_empty_results(query, expected):
    response = client.get("/services", params={"q": query})
    assert response.status_code == 200
    assert [item["id"] for item in response.json()] == expected


def test_category_and_query_intersect():
    sante = client.get("/services", params={"category": "sante"}).json()
    assert {s["id"] for s in sante} == {"amo-tadamon", "amo-salarie"}
    social = client.get("/services", params={"category": "social"}).json()
    assert {s["id"] for s in social} == {
        "asd-demande", "rsu-inscription", "logement-social", "eau-electricite",
    }
    assert client.get("/services", params={"category": "sante", "q": "reclamation"}).json() == []


@pytest.mark.parametrize("params", [{"category": "autre"}, {"q": "x" * 121}])
def test_invalid_filters(params):
    assert client.get("/services", params=params).status_code == 422


def test_unknown_service_is_not_a_success():
    response = client.get("/services/inconnu")
    assert response.status_code == 404
    assert response.json()["detail"] == "Service introuvable"
