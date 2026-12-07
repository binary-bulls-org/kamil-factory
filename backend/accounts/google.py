"""Verification of Google Identity Services ID tokens."""

from dataclasses import dataclass

from django.conf import settings
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

VALID_ISSUERS = {"accounts.google.com", "https://accounts.google.com"}


class GoogleAuthError(Exception):
    """Raised when a Google credential cannot be trusted."""


@dataclass(frozen=True)
class GoogleIdentity:
    sub: str
    email: str
    given_name: str = ""
    family_name: str = ""
    picture: str = ""


def verify_credential(credential: str) -> GoogleIdentity:
    """Check the token signature, audience, issuer and e-mail verification."""
    if not settings.GOOGLE_CLIENT_ID:
        raise GoogleAuthError("Google sign-in is not configured on the server.")
    if not credential:
        raise GoogleAuthError("Missing credential.")

    try:
        claims = id_token.verify_oauth2_token(
            credential, google_requests.Request(), settings.GOOGLE_CLIENT_ID
        )
    except ValueError as exc:
        raise GoogleAuthError(f"Invalid Google credential: {exc}") from exc

    if claims.get("iss") not in VALID_ISSUERS:
        raise GoogleAuthError("Unexpected token issuer.")
    if not claims.get("email") or not claims.get("email_verified"):
        raise GoogleAuthError("Google account e-mail is not verified.")

    return GoogleIdentity(
        sub=str(claims["sub"]),
        email=claims["email"].lower(),
        given_name=claims.get("given_name", ""),
        family_name=claims.get("family_name", ""),
        picture=claims.get("picture", ""),
    )
