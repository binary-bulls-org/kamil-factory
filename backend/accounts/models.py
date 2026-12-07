from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """Application user. Accounts are created on first Google sign-in."""

    google_sub = models.CharField(
        max_length=255,
        unique=True,
        null=True,
        blank=True,
        help_text="Stable Google account identifier (the 'sub' claim).",
    )
    avatar_url = models.URLField(max_length=500, blank=True)

    @property
    def display_name(self) -> str:
        full = self.get_full_name().strip()
        return full or self.email or self.username
