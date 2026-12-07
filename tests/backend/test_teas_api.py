import pytest
from django.urls import reverse

from brewing.models import Tea

LIST = reverse("tea-list")


def detail(pk):
    return reverse("tea-detail", args=[pk])


def test_requires_authentication(anon_client, db):
    assert anon_client.get(LIST).status_code == 403


def test_create_tea(client, user):
    payload = {
        "name": "  Da Hong Pao ",
        "kind": "oolong",
        "origin": "Wuyi",
        "vendor": "Teahouse",
        "harvest_year": 2024,
        "notes": "roasted",
    }
    response = client.post(LIST, payload, format="json")
    assert response.status_code == 201
    body = response.json()
    assert body["name"] == "Da Hong Pao"
    assert body["session_count"] == 0
    assert body["average_rating"] is None
    assert Tea.objects.get().owner == user


@pytest.mark.parametrize(
    "payload",
    [
        {"name": "", "kind": "green"},
        {"name": "   ", "kind": "green"},
        {"name": "X", "kind": "coffee"},
        {"name": "X", "kind": "green", "harvest_year": 1800},
    ],
)
def test_create_tea_validation(client, payload):
    assert client.post(LIST, payload, format="json").status_code == 400


def test_list_only_own_teas(client, make_tea, other_user):
    make_tea(name="Mine")
    make_tea(owner=other_user, name="Theirs")
    names = [t["name"] for t in client.get(LIST).json()]
    assert names == ["Mine"]


def test_cannot_access_other_users_tea(client, make_tea, other_user):
    theirs = make_tea(owner=other_user)
    assert client.get(detail(theirs.pk)).status_code == 404
    assert client.patch(detail(theirs.pk), {"name": "x"}, format="json").status_code == 404
    assert client.delete(detail(theirs.pk)).status_code == 404
    assert Tea.objects.filter(pk=theirs.pk).exists()


def test_update_and_delete(client, tea):
    response = client.patch(detail(tea.pk), {"origin": "Zhejiang"}, format="json")
    assert response.status_code == 200
    assert response.json()["origin"] == "Zhejiang"
    assert client.delete(detail(tea.pk)).status_code == 204
    assert not Tea.objects.exists()


def test_archived_hidden_by_default(client, make_tea):
    make_tea(name="Active")
    make_tea(name="Old", archived=True)
    assert [t["name"] for t in client.get(LIST).json()] == ["Active"]
    assert [t["name"] for t in client.get(LIST, {"archived": "true"}).json()] == ["Old"]
    assert [t["name"] for t in client.get(LIST, {"archived": "all"}).json()] == ["Active", "Old"]


def test_archived_tea_detail_still_reachable(client, make_tea):
    old = make_tea(archived=True)
    assert client.get(detail(old.pk)).status_code == 200


def test_filter_by_kind_and_search(client, make_tea):
    make_tea(name="Long Jing", kind="green", origin="Hangzhou")
    make_tea(name="Tie Guan Yin", kind="oolong", origin="Anxi")
    make_tea(name="Sencha", kind="green", origin="Shizuoka", vendor="Anxi Trading")
    assert [t["name"] for t in client.get(LIST, {"kind": "oolong"}).json()] == ["Tie Guan Yin"]
    assert [t["name"] for t in client.get(LIST, {"search": "anxi"}).json()] == ["Sencha", "Tie Guan Yin"]
    assert client.get(LIST, {"kind": "coffee"}).status_code == 400


def test_list_includes_session_stats(client, tea, make_session):
    make_session(rating=6)
    latest = make_session(rating=9)
    body = client.get(LIST).json()[0]
    assert body["session_count"] == 2
    assert body["average_rating"] == 7.5
    assert body["last_brewed_at"].startswith(latest.brewed_at.astimezone().strftime("%Y-%m-%d"))
