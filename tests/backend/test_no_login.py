"""DEV_NO_LOGIN: development mode where every visitor is signed in automatically."""

import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from accounts.models import User


@pytest.fixture
def no_login(settings):
    settings.DEV_NO_LOGIN = True
    settings.DEV_NO_LOGIN_EMAIL = "developer@localhost"


@pytest.mark.django_db
def test_disabled_by_default(settings):
    assert settings.DEV_NO_LOGIN is False
    client = APIClient()
    assert client.get(reverse("tea-list")).status_code == 403
    assert client.get(reverse("auth-config")).json()["user"] is None
    assert not User.objects.exists()


@pytest.mark.django_db
def test_config_reports_mode_and_developer_user(no_login):
    body = APIClient().get(reverse("auth-config")).json()
    assert body["no_login"] is True
    assert body["user"]["email"] == "developer@localhost"
    user = User.objects.get()
    assert not user.has_usable_password()
    assert not user.is_staff


@pytest.mark.django_db
def test_api_works_without_signing_in(no_login):
    client = APIClient()
    response = client.post(reverse("tea-list"), {"name": "Gyokuro", "kind": "green"}, format="json")
    assert response.status_code == 201
    # A fresh browser (no cookies) gets the same account and sees the same data.
    assert [t["name"] for t in APIClient().get(reverse("tea-list")).json()] == ["Gyokuro"]
    assert User.objects.count() == 1


@pytest.mark.django_db
def test_csrf_still_enforced(no_login):
    client = APIClient(enforce_csrf_checks=True)
    client.get(reverse("auth-config"))
    assert client.post(reverse("tea-list"), {"name": "X", "kind": "green"}, format="json").status_code == 403
    token = client.cookies["csrftoken"].value
    response = client.post(
        reverse("tea-list"), {"name": "X", "kind": "green"}, format="json", HTTP_X_CSRFTOKEN=token
    )
    assert response.status_code == 201


@pytest.mark.django_db
def test_signed_in_users_keep_their_own_account(no_login, user):
    client = APIClient()
    client.force_login(user)
    assert client.get(reverse("auth-me")).json()["email"] == user.email
    assert not User.objects.filter(email="developer@localhost").exists()


@pytest.mark.django_db
def test_admin_is_not_auto_signed_in(no_login):
    from django.test import Client

    response = Client().get("/admin/")
    assert response.status_code == 302
    assert not User.objects.exists()
