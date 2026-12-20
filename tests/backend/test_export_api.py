import csv
import io
from datetime import timedelta

from django.urls import reverse
from django.utils import timezone

EXPORT = reverse("session-list") + "export/"


def parse(response):
    assert response.status_code == 200
    text = response.content.decode("utf-8-sig")
    return list(csv.reader(io.StringIO(text, newline="")))


def test_returns_csv_attachment_with_bom(client, make_session):
    make_session()
    response = client.get(EXPORT)
    assert response.status_code == 200
    assert response["Content-Type"].startswith("text/csv")
    assert response["Content-Disposition"].startswith("attachment")
    assert response.content.startswith(b"\xef\xbb\xbf")


def test_requires_authentication(anon_client, db):
    assert anon_client.get(EXPORT).status_code == 403


def test_columns_and_newest_first(client, make_session):
    now = timezone.now()
    old = now - timedelta(days=2)
    make_session(brewed_at=old, rating=5, notes="old", flavor_tags=["floral", "honey"])
    make_session(brewed_at=now, rating=None, notes="new")
    rows = parse(client.get(EXPORT))
    header = rows[0]
    assert header[:9] == [
        "date", "tea", "kind", "method", "vessel", "rating", "notes", "flavor_tags", "water_temp_c",
    ]
    assert header[9:] == ["infusion_1_seconds", "infusion_2_seconds", "infusion_3_seconds"]
    assert len(rows) == 3
    newest, oldest = rows[1], rows[2]
    assert newest[6] == "new" and newest[5] == ""
    assert oldest[6] == "old" and oldest[5] == "5"
    assert oldest[1] == "Long Jing"
    assert oldest[2] == "green"
    assert oldest[3] == "gongfu"
    assert oldest[4] == "gaiwan"
    assert oldest[7] == "floral; honey"
    assert oldest[8] == "85"
    assert oldest[9:] == ["10", "15", "20"]
    assert oldest[0].startswith(old.strftime("%Y-%m"))


def test_infusion_columns_follow_longest_brew(client, make_session):
    now = timezone.now()
    make_session(brewed_at=now, infusions=(30,))
    make_session(brewed_at=now - timedelta(hours=1), infusions=(10, 20, 30))
    rows = parse(client.get(EXPORT))
    assert [c for c in rows[0] if c.startswith("infusion_")] == [
        "infusion_1_seconds", "infusion_2_seconds", "infusion_3_seconds",
    ]
    assert rows[1][9:] == ["30", "", ""]
    assert rows[2][9:] == ["10", "20", "30"]


def test_no_infusions_means_no_infusion_columns(client, make_session):
    make_session(infusions=())
    rows = parse(client.get(EXPORT))
    assert len(rows) == 2
    assert not [c for c in rows[0] if c.startswith("infusion_")]
    assert len(rows[1]) == len(rows[0])


def test_filter_by_tea(client, make_tea, make_session):
    other_tea = make_tea(name="Da Hong Pao", kind="oolong")
    make_session(notes="green one")
    make_session(tea_obj=other_tea, notes="oolong one")
    all_rows = parse(client.get(EXPORT))
    assert sorted(r[6] for r in all_rows[1:]) == ["green one", "oolong one"]
    rows = parse(client.get(EXPORT, {"tea": other_tea.pk}))
    assert [r[6] for r in rows[1:]] == ["oolong one"]
    assert rows[1][1] == "Da Hong Pao"


def test_empty_exports_only_header(client, make_tea):
    rows = parse(client.get(EXPORT))
    assert len(rows) == 1 and rows[0][0] == "date"
    empty_tea = make_tea(name="Unused")
    rows = parse(client.get(EXPORT, {"tea": empty_tea.pk}))
    assert len(rows) == 1 and rows[0][0] == "date"


def test_special_characters_round_trip(client, make_tea, make_session):
    tea = make_tea(name='Yunnan, "gold"')
    notes = 'Sweet, "deep"\nsecond line — zażółć gęślą jaźń'
    make_session(tea_obj=tea, notes=notes)
    rows = parse(client.get(EXPORT))
    assert len(rows) == 2
    assert rows[1][1] == 'Yunnan, "gold"'
    assert rows[1][6] == notes


def test_isolation_other_users_brews_never_exported(client, other_user, make_tea, make_session):
    foreign_tea = make_tea(owner=other_user, name="Secret")
    make_session(owner=other_user, tea_obj=foreign_tea, notes="not yours")
    make_session(notes="mine")
    response = client.get(EXPORT)
    assert b"not yours" not in response.content
    assert b"Secret" not in response.content
    assert [r[6] for r in parse(response)[1:]] == ["mine"]


def test_foreign_or_missing_tea_is_404(client, other_user, make_tea, make_session):
    foreign_tea = make_tea(owner=other_user, name="Secret")
    make_session(owner=other_user, tea_obj=foreign_tea, notes="not yours")
    assert client.get(EXPORT, {"tea": foreign_tea.pk}).status_code == 404
    assert client.get(EXPORT, {"tea": 999999}).status_code == 404


def test_non_integer_tea_is_400(client, db):
    assert client.get(EXPORT, {"tea": "abc"}).status_code == 400
