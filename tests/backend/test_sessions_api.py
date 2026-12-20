from datetime import timedelta

import pytest
from django.urls import reverse
from django.utils import timezone

from brewing.models import BrewSession, Infusion

LIST = reverse("session-list")


def detail(pk):
    return reverse("session-detail", args=[pk])


@pytest.fixture
def payload(tea):
    return {
        "tea": tea.pk,
        "method": "gongfu",
        "vessel": "gaiwan",
        "leaf_grams": "5.5",
        "water_ml": 110,
        "water_temp_c": 90,
        "water_note": "spring water",
        "rating": 8,
        "aroma": 9,
        "sweetness": 7,
        "flavor_tags": ["floral", "honey", "floral"],
        "notes": "Lovely.",
        "infusions": [
            {"seconds": 10, "rating": 7},
            {"seconds": 15, "note": "peak"},
            {"seconds": 25},
        ],
    }


def test_requires_authentication(anon_client, db):
    assert anon_client.get(LIST).status_code == 403


def test_create_session_with_infusions(client, user, payload):
    response = client.post(LIST, payload, format="json")
    assert response.status_code == 201, response.json()
    body = response.json()
    assert body["tea_detail"] == {"id": payload["tea"], "name": "Long Jing", "kind": "green"}
    assert body["ratio"] == "5.0"
    assert body["total_seconds"] == 50
    assert body["flavor_tags"] == ["floral", "honey"]
    assert [(i["position"], i["seconds"]) for i in body["infusions"]] == [(1, 10), (2, 15), (3, 25)]
    assert body["infusions"][1]["note"] == "peak"
    session = BrewSession.objects.get()
    assert session.owner == user
    assert session.infusions.count() == 3


def test_create_session_without_infusions_or_rating(client, payload):
    del payload["infusions"]
    payload["rating"] = None
    response = client.post(LIST, payload, format="json")
    assert response.status_code == 201
    assert response.json()["infusions"] == []
    assert response.json()["total_seconds"] == 0


@pytest.mark.parametrize(
    "field,value",
    [
        ("rating", 0),
        ("rating", 11),
        ("aroma", 12),
        ("water_temp_c", 101),
        ("water_ml", 0),
        ("leaf_grams", "0"),
        ("method", "microwave"),
        ("vessel", "bucket"),
        ("flavor_tags", ["bacon"]),
        ("infusions", [{"seconds": 0}]),
        ("infusions", [{"seconds": 10, "rating": 11}]),
        ("infusions", [{"seconds": 5}] * 31),
    ],
)
def test_validation(client, payload, field, value):
    payload[field] = value
    response = client.post(LIST, payload, format="json")
    assert response.status_code == 400
    assert field in response.json()


def test_cannot_use_other_users_tea(client, payload, make_tea, other_user):
    payload["tea"] = make_tea(owner=other_user).pk
    response = client.post(LIST, payload, format="json")
    assert response.status_code == 400
    assert "tea" in response.json()


def test_list_only_own_sessions(client, make_session, other_user, make_tea):
    mine = make_session()
    make_session(owner=other_user, tea_obj=make_tea(owner=other_user))
    assert [s["id"] for s in client.get(LIST).json()] == [mine.pk]


def test_cannot_touch_other_users_session(client, other_user, make_tea, make_session):
    theirs = make_session(owner=other_user, tea_obj=make_tea(owner=other_user))
    assert client.get(detail(theirs.pk)).status_code == 404
    assert client.patch(detail(theirs.pk), {"rating": 1}, format="json").status_code == 404
    assert client.delete(detail(theirs.pk)).status_code == 404


def test_patch_without_infusions_keeps_them(client, make_session):
    session = make_session(infusions=(10, 20))
    response = client.patch(detail(session.pk), {"rating": 10}, format="json")
    assert response.status_code == 200
    assert response.json()["rating"] == 10
    assert [i["seconds"] for i in response.json()["infusions"]] == [10, 20]


def test_update_replaces_infusions(client, make_session):
    session = make_session(infusions=(10, 20, 30))
    response = client.patch(
        detail(session.pk), {"infusions": [{"seconds": 40}, {"seconds": 50}]}, format="json"
    )
    assert response.status_code == 200
    assert [(i["position"], i["seconds"]) for i in response.json()["infusions"]] == [(1, 40), (2, 50)]
    assert Infusion.objects.count() == 2


def test_delete_session(client, make_session):
    session = make_session()
    assert client.delete(detail(session.pk)).status_code == 204
    assert not BrewSession.objects.exists()
    assert not Infusion.objects.exists()


def test_filters(client, make_session, make_tea):
    other_tea = make_tea(name="Bai Hao")
    low = make_session(rating=4)
    high = make_session(rating=9, tea_obj=other_tea)
    assert [s["id"] for s in client.get(LIST, {"tea": other_tea.pk}).json()] == [high.pk]
    assert [s["id"] for s in client.get(LIST, {"min_rating": 5}).json()] == [high.pk]
    assert {s["id"] for s in client.get(LIST).json()} == {low.pk, high.pk}
    assert client.get(LIST, {"tea": "abc"}).status_code == 400


def _ids(client, **params):
    return {s["id"] for s in client.get(LIST, params).json()}


def test_search_by_tea_name(client, make_session, make_tea):
    oolong = make_session(tea_obj=make_tea(name="Milky Oolong"))
    sencha = make_session(tea_obj=make_tea(name="Sencha"))
    assert _ids(client, search="oolo") == {oolong.pk}
    assert _ids(client, search="OOLO") == {oolong.pk}
    assert _ids(client, search="  oolo  ") == {oolong.pk}
    assert _ids(client, search="") == {oolong.pk, sencha.pk}
    assert _ids(client, search="   ") == {oolong.pk, sencha.pk}


def test_search_ignores_notes_origin_vendor(client, make_session, make_tea):
    by_notes = make_session(tea_obj=make_tea(name="Sencha"), notes="tastes like oolong")
    by_origin = make_session(tea_obj=make_tea(name="Gyokuro", origin="oolong land"))
    by_vendor = make_session(tea_obj=make_tea(name="Matcha", vendor="oolong shop"))
    match = make_session(tea_obj=make_tea(name="Oolong Classic"))
    assert _ids(client, search="oolong") == {match.pk}
    assert not {by_notes.pk, by_origin.pk, by_vendor.pk} & _ids(client, search="oolong")


def test_search_combines_with_filters(client, make_session, make_tea):
    oolong = make_tea(name="Milky Oolong")
    other = make_tea(name="Sencha")
    make_session(tea_obj=oolong, rating=4)
    high = make_session(tea_obj=oolong, rating=9)
    make_session(tea_obj=other, rating=9)
    assert _ids(client, search="oolo", min_rating=5) == {high.pk}
    assert _ids(client, search="oolo", tea=other.pk) == set()


def test_search_only_own_sessions(client, make_session, make_tea, other_user):
    make_session(owner=other_user, tea_obj=make_tea(owner=other_user, name="Milky Oolong"))
    mine = make_session(tea_obj=make_tea(name="Oolong Mine"))
    assert _ids(client, search="oolo") == {mine.pk}


def test_ordered_newest_first(client, make_session):
    now = timezone.now()
    old = make_session(brewed_at=now - timedelta(days=2))
    new = make_session(brewed_at=now)
    assert [s["id"] for s in client.get(LIST).json()] == [new.pk, old.pk]
