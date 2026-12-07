import pytest
from rest_framework.test import APIClient

from accounts.models import User
from brewing.models import BrewSession, Infusion, Tea


@pytest.fixture
def user(db):
    return User.objects.create_user(username="ania@example.com", email="ania@example.com", password=None)


@pytest.fixture
def other_user(db):
    return User.objects.create_user(username="bo@example.com", email="bo@example.com", password=None)


@pytest.fixture
def anon_client():
    return APIClient()


@pytest.fixture
def client(user):
    api = APIClient()
    api.force_authenticate(user)
    return api


@pytest.fixture
def other_client(other_user):
    api = APIClient()
    api.force_authenticate(other_user)
    return api


@pytest.fixture
def make_tea(user):
    def factory(owner=None, **kwargs):
        data = {"name": "Long Jing", "kind": "green", "origin": "Hangzhou"}
        data.update(kwargs)
        return Tea.objects.create(owner=owner or user, **data)

    return factory


@pytest.fixture
def tea(make_tea):
    return make_tea()


@pytest.fixture
def make_session(user, tea):
    def factory(owner=None, tea_obj=None, infusions=(10, 15, 20), **kwargs):
        data = {
            "method": "gongfu",
            "vessel": "gaiwan",
            "leaf_grams": "5.0",
            "water_ml": 100,
            "water_temp_c": 85,
        }
        data.update(kwargs)
        session = BrewSession.objects.create(owner=owner or user, tea=tea_obj or tea, **data)
        for position, seconds in enumerate(infusions, start=1):
            Infusion.objects.create(session=session, position=position, seconds=seconds)
        return session

    return factory
