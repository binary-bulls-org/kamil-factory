from unittest import mock

import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from accounts.google import GoogleAuthError, GoogleIdentity, verify_credential
from accounts.models import User

IDENTITY = GoogleIdentity(
    sub="google-123",
    email="mei@example.com",
    given_name="Mei",
    family_name="Lin",
    picture="https://example.com/mei.png",
)


@pytest.fixture
def csrf_client():
    return APIClient(enforce_csrf_checks=True)


def test_config_is_public_and_sets_csrf_cookie(anon_client, settings):
    settings.GOOGLE_CLIENT_ID = "client-id.apps.googleusercontent.com"
    settings.DEV_LOGIN_ENABLED = False
    response = anon_client.get(reverse("auth-config"))
    assert response.status_code == 200
    assert response.json() == {
        "google_client_id": "client-id.apps.googleusercontent.com",
        "dev_login_enabled": False,
        "no_login": False,
        "user": None,
    }
    assert "csrftoken" in response.cookies


def test_config_reports_signed_in_user(client, user):
    response = client.get(reverse("auth-config"))
    assert response.json()["user"]["email"] == user.email


@pytest.mark.django_db
def test_google_login_creates_user_and_session(anon_client):
    with mock.patch("accounts.views.verify_credential", return_value=IDENTITY) as verify:
        response = anon_client.post(reverse("auth-google"), {"credential": "token"}, format="json")
    verify.assert_called_once_with("token")
    assert response.status_code == 200
    assert response.json()["name"] == "Mei Lin"
    user = User.objects.get(google_sub="google-123")
    assert user.email == "mei@example.com"
    assert not user.has_usable_password()
    assert anon_client.get(reverse("auth-me")).json()["email"] == "mei@example.com"


@pytest.mark.django_db
def test_google_login_reuses_existing_user_and_updates_profile(anon_client):
    existing = User.objects.create(username="x", email="old@example.com", google_sub="google-123")
    with mock.patch("accounts.views.verify_credential", return_value=IDENTITY):
        anon_client.post(reverse("auth-google"), {"credential": "token"}, format="json")
    existing.refresh_from_db()
    assert User.objects.count() == 1
    assert existing.email == "mei@example.com"
    assert existing.avatar_url == "https://example.com/mei.png"


@pytest.mark.django_db
def test_google_login_links_account_with_same_email(anon_client):
    existing = User.objects.create(username="mei@example.com", email="MEI@example.com")
    with mock.patch("accounts.views.verify_credential", return_value=IDENTITY):
        anon_client.post(reverse("auth-google"), {"credential": "token"}, format="json")
    existing.refresh_from_db()
    assert existing.google_sub == "google-123"
    assert User.objects.count() == 1


@pytest.mark.django_db
def test_google_login_rejects_bad_credential(anon_client):
    with mock.patch("accounts.views.verify_credential", side_effect=GoogleAuthError("nope")):
        response = anon_client.post(reverse("auth-google"), {"credential": "bad"}, format="json")
    assert response.status_code == 401
    assert response.json() == {"detail": "nope"}
    assert User.objects.count() == 0


@pytest.mark.django_db
def test_google_login_requires_credential(anon_client):
    response = anon_client.post(reverse("auth-google"), {}, format="json")
    assert response.status_code == 400


@pytest.mark.django_db
def test_login_requires_csrf_token(csrf_client):
    response = csrf_client.post(reverse("auth-google"), {"credential": "t"}, format="json")
    assert response.status_code == 403


@pytest.mark.django_db
def test_login_with_csrf_token_passes(csrf_client):
    csrf_client.get(reverse("auth-config"))
    token = csrf_client.cookies["csrftoken"].value
    with mock.patch("accounts.views.verify_credential", return_value=IDENTITY):
        response = csrf_client.post(
            reverse("auth-google"), {"credential": "t"}, format="json", HTTP_X_CSRFTOKEN=token
        )
    assert response.status_code == 200


@pytest.mark.django_db
def test_dev_login_disabled_by_default(anon_client, settings):
    settings.DEV_LOGIN_ENABLED = False
    response = anon_client.post(reverse("auth-dev-login"), {"email": "a@b.co"}, format="json")
    assert response.status_code == 404
    assert User.objects.count() == 0


@pytest.mark.django_db
def test_dev_login_when_enabled(anon_client, settings):
    settings.DEV_LOGIN_ENABLED = True
    response = anon_client.post(
        reverse("auth-dev-login"), {"email": "Tester@Example.com", "name": "Tester"}, format="json"
    )
    assert response.status_code == 200
    assert response.json()["email"] == "tester@example.com"
    assert anon_client.get(reverse("auth-me")).status_code == 200
    # Second login reuses the account.
    anon_client.post(reverse("auth-dev-login"), {"email": "tester@example.com"}, format="json")
    assert User.objects.count() == 1


@pytest.mark.django_db
def test_dev_login_validates_email(anon_client, settings):
    settings.DEV_LOGIN_ENABLED = True
    response = anon_client.post(reverse("auth-dev-login"), {"email": "nope"}, format="json")
    assert response.status_code == 400


@pytest.mark.django_db
def test_logout_ends_session(anon_client, settings):
    settings.DEV_LOGIN_ENABLED = True
    anon_client.post(reverse("auth-dev-login"), {"email": "a@b.co"}, format="json")
    assert anon_client.post(reverse("auth-logout")).status_code == 204
    assert anon_client.get(reverse("auth-me")).status_code == 403


@pytest.mark.django_db
def test_me_requires_login(anon_client):
    assert anon_client.get(reverse("auth-me")).status_code == 403


class TestVerifyCredential:
    CLAIMS = {
        "iss": "https://accounts.google.com",
        "sub": "42",
        "email": "Zen@Example.com",
        "email_verified": True,
        "given_name": "Zen",
    }

    def test_requires_configured_client_id(self, settings):
        settings.GOOGLE_CLIENT_ID = ""
        with pytest.raises(GoogleAuthError, match="not configured"):
            verify_credential("token")

    def test_requires_credential(self, settings):
        settings.GOOGLE_CLIENT_ID = "cid"
        with pytest.raises(GoogleAuthError, match="Missing"):
            verify_credential("")

    def test_returns_identity_for_valid_token(self, settings):
        settings.GOOGLE_CLIENT_ID = "cid"
        with mock.patch("accounts.google.id_token.verify_oauth2_token", return_value=self.CLAIMS) as v:
            identity = verify_credential("token")
        assert v.call_args.args[0] == "token"
        assert v.call_args.args[2] == "cid"
        assert identity == GoogleIdentity(sub="42", email="zen@example.com", given_name="Zen")

    def test_wraps_library_errors(self, settings):
        settings.GOOGLE_CLIENT_ID = "cid"
        with mock.patch("accounts.google.id_token.verify_oauth2_token", side_effect=ValueError("expired")):
            with pytest.raises(GoogleAuthError, match="expired"):
                verify_credential("token")

    def test_rejects_foreign_issuer(self, settings):
        settings.GOOGLE_CLIENT_ID = "cid"
        claims = {**self.CLAIMS, "iss": "evil.example.com"}
        with mock.patch("accounts.google.id_token.verify_oauth2_token", return_value=claims):
            with pytest.raises(GoogleAuthError, match="issuer"):
                verify_credential("token")

    def test_rejects_unverified_email(self, settings):
        settings.GOOGLE_CLIENT_ID = "cid"
        claims = {**self.CLAIMS, "email_verified": False}
        with mock.patch("accounts.google.id_token.verify_oauth2_token", return_value=claims):
            with pytest.raises(GoogleAuthError, match="verified"):
                verify_credential("token")
