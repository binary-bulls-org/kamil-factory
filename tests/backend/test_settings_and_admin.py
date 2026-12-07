import pytest
from django.urls import reverse

from accounts.models import User
from config.settings import env_bool, env_list


@pytest.mark.parametrize(
    "raw,expected",
    [("1", True), ("true", True), (" YES ", True), ("on", True), ("0", False), ("no", False), ("", False)],
)
def test_env_bool(monkeypatch, raw, expected):
    monkeypatch.setenv("CZARKA_FLAG", raw)
    assert env_bool("CZARKA_FLAG") is expected


def test_env_bool_default(monkeypatch):
    monkeypatch.delenv("CZARKA_FLAG", raising=False)
    assert env_bool("CZARKA_FLAG", default=True) is True


def test_env_list(monkeypatch):
    monkeypatch.setenv("CZARKA_LIST", " a.com, ,b.com ")
    assert env_list("CZARKA_LIST") == ["a.com", "b.com"]
    monkeypatch.delenv("CZARKA_LIST")
    assert env_list("CZARKA_LIST", "x,y") == ["x", "y"]


@pytest.mark.django_db
@pytest.mark.parametrize(
    "url",
    ["admin:brewing_tea_changelist", "admin:brewing_brewsession_changelist", "admin:accounts_user_changelist"],
)
def test_admin_pages_render(client, url, make_session):
    make_session()
    admin = User.objects.create_superuser("admin", "admin@example.com", "pass-word-123")
    from django.test import Client

    browser = Client()
    browser.force_login(admin)
    assert browser.get(reverse(url)).status_code == 200
