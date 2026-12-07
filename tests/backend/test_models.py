from decimal import Decimal

import pytest
from django.core.exceptions import ValidationError
from django.db import IntegrityError

from brewing.models import BrewSession, Infusion


def test_tea_str(tea):
    assert str(tea) == "Long Jing"


def test_ratio_is_grams_per_100ml(make_session):
    session = make_session(leaf_grams="7.0", water_ml=120)
    assert session.ratio == Decimal("5.8")


def test_session_str_contains_tea_and_date(make_session):
    session = make_session()
    assert str(session).startswith("Long Jing @ ")


def test_sessions_are_newest_first(make_session):
    first = make_session()
    second = make_session()
    assert list(BrewSession.objects.all()) == [second, first]


def test_infusions_ordered_by_position(make_session):
    session = make_session(infusions=(30, 10, 20))
    assert [i.seconds for i in session.infusions.all()] == [30, 10, 20]
    assert [i.position for i in session.infusions.all()] == [1, 2, 3]
    assert str(session.infusions.first()) == "#1 30s"


@pytest.mark.parametrize("rating", [0, 11])
def test_rating_outside_1_to_10_is_invalid(make_session, rating):
    session = make_session()
    session.rating = rating
    with pytest.raises(ValidationError):
        session.full_clean()


def test_infusion_position_unique_per_session(make_session):
    session = make_session(infusions=(10,))
    with pytest.raises(IntegrityError):
        Infusion.objects.create(session=session, position=1, seconds=20)


def test_deleting_tea_deletes_its_sessions(tea, make_session):
    make_session()
    tea.delete()
    assert BrewSession.objects.count() == 0
    assert Infusion.objects.count() == 0


def test_user_display_name(user):
    assert user.display_name == "ania@example.com"
    user.first_name, user.last_name = "Ania", "Nowak"
    assert user.display_name == "Ania Nowak"
