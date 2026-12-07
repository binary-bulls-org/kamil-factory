from datetime import UTC, datetime

import pytest

URL = "/api/export/"


def test_export_returns_json_with_expected_keys(client, make_session):
    make_session()
    response = client.get(URL)
    assert response.status_code == 200
    assert response["Content-Type"].startswith("application/json")
    body = response.json()
    assert {"exported_at", "teas", "sessions"} <= set(body)
    parsed = datetime.fromisoformat(body["exported_at"].replace("Z", "+00:00"))
    assert parsed.tzinfo is not None
    assert parsed.utcoffset().total_seconds() == 0
    assert len(body["teas"]) == 1
    assert len(body["sessions"]) == 1


def test_export_content_disposition(client):
    before = datetime.now(UTC).date()
    response = client.get(URL)
    after = datetime.now(UTC).date()
    allowed = {'attachment; filename="czarka-export-%s.json"' % d.isoformat() for d in (before, after)}
    assert response["Content-Disposition"] in allowed


def test_export_includes_archived_teas(client, make_tea):
    active = make_tea(name="Active")
    archived = make_tea(name="Old", archived=True)
    ids = {t["id"] for t in client.get(URL).json()["teas"]}
    assert ids == {active.pk, archived.pk}


def test_export_sessions_with_infusions_ordered_by_position(client, make_session):
    first = make_session(infusions=(10, 15, 20))
    second = make_session(infusions=(5, 7))
    sessions = {s["id"]: s for s in client.get(URL).json()["sessions"]}
    assert set(sessions) == {first.pk, second.pk}
    assert [i["position"] for i in sessions[first.pk]["infusions"]] == [1, 2, 3]
    assert [i["seconds"] for i in sessions[first.pk]["infusions"]] == [10, 15, 20]
    assert [i["position"] for i in sessions[second.pk]["infusions"]] == [1, 2]
    assert [i["seconds"] for i in sessions[second.pk]["infusions"]] == [5, 7]


def test_export_sessions_reference_exported_teas(client, make_tea, make_session):
    other_tea = make_tea(name="Second", archived=True)
    make_session()
    make_session(tea_obj=other_tea)
    body = client.get(URL).json()
    tea_ids = {t["id"] for t in body["teas"]}
    assert len(body["sessions"]) == 2
    for session in body["sessions"]:
        assert session["tea"] in tea_ids


def test_export_isolation_between_users(client, other_client, other_user, make_tea, make_session):
    mine_tea = make_tea(name="Mine")
    mine = make_session(tea_obj=mine_tea)
    theirs_tea = make_tea(owner=other_user, name="Theirs")
    theirs = make_session(owner=other_user, tea_obj=theirs_tea, infusions=(1, 2, 3, 4))

    mine_response = client.get(URL)
    assert mine_response.status_code == 200
    mine_body = mine_response.json()
    assert {t["id"] for t in mine_body["teas"]} == {mine_tea.pk}
    assert {s["id"] for s in mine_body["sessions"]} == {mine.pk}
    assert "Theirs" not in mine_response.content.decode()

    their_response = other_client.get(URL)
    their_body = their_response.json()
    assert {t["id"] for t in their_body["teas"]} == {theirs_tea.pk}
    assert {s["id"] for s in their_body["sessions"]} == {theirs.pk}
    assert len(their_body["sessions"][0]["infusions"]) == 4
    assert "Mine" not in their_response.content.decode()


def test_export_requires_authentication(anon_client, db):
    assert anon_client.get(URL).status_code == 403


@pytest.mark.parametrize("method", ["post", "put", "patch", "delete"])
def test_export_only_allows_get(client, method):
    assert getattr(client, method)(URL).status_code == 405


def test_export_empty_for_user_without_data(client, other_user, make_tea):
    make_tea(owner=other_user)
    response = client.get(URL)
    assert response.status_code == 200
    body = response.json()
    assert body["teas"] == []
    assert body["sessions"] == []


def test_export_matches_existing_api_fields(client, make_tea, make_session):
    tea = make_tea(name="Fields")
    make_tea(name="Archived", archived=True)
    make_session(tea_obj=tea, aroma=7, body=6, water_note="spring", flavor_tags=["nutty", "sweet"], rating=8)
    body = client.get(URL).json()

    api_teas = {t["id"]: t for t in client.get("/api/teas/?archived=all").json()}
    api_sessions = {s["id"]: s for s in client.get("/api/sessions/").json()}
    assert {t["id"] for t in body["teas"]} == set(api_teas)
    assert {s["id"] for s in body["sessions"]} == set(api_sessions)
    for t in body["teas"]:
        assert t == api_teas[t["id"]]
    for s in body["sessions"]:
        assert s == api_sessions[s["id"]]
        for key in ("aroma", "body", "water_note", "flavor_tags", "infusions"):
            assert key in s
