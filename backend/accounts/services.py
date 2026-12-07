from django.db import transaction

from .google import GoogleIdentity
from .models import User


@transaction.atomic
def user_from_google(identity: GoogleIdentity) -> User:
    """Find the user for a Google identity, creating or linking one if needed."""
    user = User.objects.filter(google_sub=identity.sub).first()
    if user is None:
        # Link an account created earlier with the same e-mail (e.g. dev login).
        user = User.objects.filter(email__iexact=identity.email, google_sub__isnull=True).first()
    if user is None:
        user = User(username=identity.email, email=identity.email)
        user.set_unusable_password()

    user.google_sub = identity.sub
    user.email = identity.email
    user.first_name = identity.given_name[:150]
    user.last_name = identity.family_name[:150]
    user.avatar_url = identity.picture[:500]
    user.save()
    return user


def user_for_dev_login(email: str, name: str = "") -> User:
    email = email.strip().lower()
    user, created = User.objects.get_or_create(
        email=email, defaults={"username": email, "first_name": name.strip()[:150]}
    )
    if created:
        user.set_unusable_password()
        user.save()
    return user
