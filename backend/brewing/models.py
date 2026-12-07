from decimal import Decimal

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone

RATING_VALIDATORS = [MinValueValidator(1), MaxValueValidator(10)]


class TeaKind(models.TextChoices):
    GREEN = "green", "Green"
    WHITE = "white", "White"
    YELLOW = "yellow", "Yellow"
    OOLONG = "oolong", "Oolong"
    RED = "red", "Red (black)"
    DARK = "dark", "Dark / Pu-erh"
    HERBAL = "herbal", "Herbal"
    OTHER = "other", "Other"


class BrewMethod(models.TextChoices):
    GONGFU = "gongfu", "Gongfu cha"
    WESTERN = "western", "Western"
    KYUSU = "kyusu", "Kyusu"
    GRANDPA = "grandpa", "Grandpa style"
    COLD = "cold", "Cold brew"


class Vessel(models.TextChoices):
    GAIWAN = "gaiwan", "Gaiwan"
    YIXING = "yixing", "Yixing teapot"
    KYUSU = "kyusu", "Kyusu"
    TEAPOT = "teapot", "Teapot"
    MUG = "mug", "Mug"
    GLASS = "glass", "Glass"
    OTHER = "other", "Other"


# Flavour notes offered in the UI. Stored as keys so both languages share them.
FLAVOR_TAGS = (
    "floral",
    "fruity",
    "citrus",
    "honey",
    "sweet",
    "vegetal",
    "grassy",
    "marine",
    "nutty",
    "roasted",
    "smoky",
    "malty",
    "chocolate",
    "spicy",
    "woody",
    "earthy",
    "mineral",
    "creamy",
    "umami",
    "camphor",
)


class OwnedModel(models.Model):
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Tea(OwnedModel):
    """A tea on the user's shelf."""

    name = models.CharField(max_length=120)
    kind = models.CharField(max_length=16, choices=TeaKind.choices, default=TeaKind.GREEN)
    origin = models.CharField(max_length=120, blank=True)
    vendor = models.CharField(max_length=120, blank=True)
    harvest_year = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=[MinValueValidator(1900), MaxValueValidator(2100)]
    )
    notes = models.TextField(blank=True)
    archived = models.BooleanField(default=False)

    class Meta:
        ordering = ["archived", "name"]
        indexes = [models.Index(fields=["owner", "archived"])]

    def __str__(self) -> str:
        return self.name


class BrewSession(OwnedModel):
    """One sitting with one tea: parameters, the infusions and how it tasted."""

    tea = models.ForeignKey(Tea, on_delete=models.CASCADE, related_name="sessions")
    brewed_at = models.DateTimeField(default=timezone.now)
    method = models.CharField(max_length=16, choices=BrewMethod.choices, default=BrewMethod.GONGFU)
    vessel = models.CharField(max_length=16, choices=Vessel.choices, default=Vessel.GAIWAN)
    leaf_grams = models.DecimalField(
        max_digits=5,
        decimal_places=1,
        validators=[MinValueValidator(Decimal("0.1")), MaxValueValidator(Decimal("500"))],
    )
    water_ml = models.PositiveIntegerField(validators=[MinValueValidator(10), MaxValueValidator(5000)])
    water_temp_c = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(100)]
    )
    water_note = models.CharField(max_length=120, blank=True)

    rating = models.PositiveSmallIntegerField(null=True, blank=True, validators=RATING_VALIDATORS)
    aroma = models.PositiveSmallIntegerField(null=True, blank=True, validators=RATING_VALIDATORS)
    body = models.PositiveSmallIntegerField(null=True, blank=True, validators=RATING_VALIDATORS)
    sweetness = models.PositiveSmallIntegerField(null=True, blank=True, validators=RATING_VALIDATORS)
    bitterness = models.PositiveSmallIntegerField(null=True, blank=True, validators=RATING_VALIDATORS)
    astringency = models.PositiveSmallIntegerField(null=True, blank=True, validators=RATING_VALIDATORS)
    aftertaste = models.PositiveSmallIntegerField(null=True, blank=True, validators=RATING_VALIDATORS)

    flavor_tags = models.JSONField(default=list, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-brewed_at", "-id"]
        indexes = [models.Index(fields=["owner", "-brewed_at"])]

    def __str__(self) -> str:
        return f"{self.tea} @ {self.brewed_at:%Y-%m-%d %H:%M}"

    @property
    def ratio(self) -> Decimal | None:
        """Grams of leaf per 100 ml of water."""
        if not self.water_ml:
            return None
        return (Decimal(self.leaf_grams) * 100 / self.water_ml).quantize(Decimal("0.1"))


class Infusion(models.Model):
    """A single steep within a session."""

    session = models.ForeignKey(BrewSession, on_delete=models.CASCADE, related_name="infusions")
    position = models.PositiveSmallIntegerField()
    seconds = models.PositiveIntegerField(validators=[MinValueValidator(1), MaxValueValidator(86400)])
    rating = models.PositiveSmallIntegerField(null=True, blank=True, validators=RATING_VALIDATORS)
    note = models.CharField(max_length=200, blank=True)

    class Meta:
        ordering = ["position"]
        constraints = [
            models.UniqueConstraint(fields=["session", "position"], name="unique_infusion_position")
        ]

    def __str__(self) -> str:
        return f"#{self.position} {self.seconds}s"
