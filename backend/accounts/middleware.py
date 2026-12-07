"""Development mode without sign-in (DEV_NO_LOGIN=1)."""

import logging

from django.conf import settings
from django.contrib.auth import login
from django.core.exceptions import MiddlewareNotUsed

from .services import user_for_dev_login

logger = logging.getLogger(__name__)

BACKEND = "django.contrib.auth.backends.ModelBackend"


class DevNoLoginMiddleware:
    """Sign every anonymous request in as the local developer account.

    Django drops this middleware entirely at startup unless DEV_NO_LOGIN is on.
    A real session is created, so CSRF and everything else behave as usual.
    """

    def __init__(self, get_response):
        if not settings.DEV_NO_LOGIN:
            raise MiddlewareNotUsed
        logger.warning(
            "DEV_NO_LOGIN is on: every visitor is signed in as %s. Never use this on a public server.",
            settings.DEV_NO_LOGIN_EMAIL,
        )
        self.get_response = get_response

    def __call__(self, request):
        if not request.user.is_authenticated and not request.path.startswith("/admin/"):
            user = user_for_dev_login(settings.DEV_NO_LOGIN_EMAIL, "Developer")
            login(request, user, backend=BACKEND)
        return self.get_response(request)
