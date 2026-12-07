from django.db import transaction
from rest_framework import serializers

from .models import FLAVOR_TAGS, BrewSession, Infusion, Tea

MAX_INFUSIONS = 30


class TeaSerializer(serializers.ModelSerializer):
    session_count = serializers.IntegerField(read_only=True, default=0)
    average_rating = serializers.FloatField(read_only=True, default=None)
    last_brewed_at = serializers.DateTimeField(read_only=True, default=None)

    class Meta:
        model = Tea
        fields = [
            "id",
            "name",
            "kind",
            "origin",
            "vendor",
            "harvest_year",
            "notes",
            "archived",
            "session_count",
            "average_rating",
            "last_brewed_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]

    def validate_name(self, value: str) -> str:
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Name cannot be blank.")
        return value


class TeaSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Tea
        fields = ["id", "name", "kind"]


class InfusionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Infusion
        fields = ["position", "seconds", "rating", "note"]
        read_only_fields = ["position"]


class BrewSessionSerializer(serializers.ModelSerializer):
    tea = serializers.PrimaryKeyRelatedField(queryset=Tea.objects.none())
    tea_detail = TeaSummarySerializer(source="tea", read_only=True)
    infusions = InfusionSerializer(many=True, required=False)
    ratio = serializers.DecimalField(max_digits=6, decimal_places=1, read_only=True)
    total_seconds = serializers.SerializerMethodField()
    flavor_tags = serializers.ListField(
        child=serializers.ChoiceField(choices=FLAVOR_TAGS), required=False, max_length=len(FLAVOR_TAGS)
    )

    class Meta:
        model = BrewSession
        fields = [
            "id",
            "tea",
            "tea_detail",
            "brewed_at",
            "method",
            "vessel",
            "leaf_grams",
            "water_ml",
            "water_temp_c",
            "water_note",
            "ratio",
            "rating",
            "aroma",
            "body",
            "sweetness",
            "bitterness",
            "astringency",
            "aftertaste",
            "flavor_tags",
            "notes",
            "infusions",
            "total_seconds",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request is not None and request.user.is_authenticated:
            # Only the user's own teas are valid choices.
            self.fields["tea"].queryset = Tea.objects.filter(owner=request.user)

    def get_total_seconds(self, obj: BrewSession) -> int:
        return sum(infusion.seconds for infusion in obj.infusions.all())

    def validate_flavor_tags(self, value: list[str]) -> list[str]:
        # Keep the user's order, drop duplicates.
        return list(dict.fromkeys(value))

    def validate_infusions(self, value: list[dict]) -> list[dict]:
        if len(value) > MAX_INFUSIONS:
            raise serializers.ValidationError(f"At most {MAX_INFUSIONS} infusions per session.")
        return value

    @staticmethod
    def _write_infusions(session: BrewSession, infusions: list[dict]) -> None:
        session.infusions.all().delete()
        Infusion.objects.bulk_create(
            Infusion(session=session, position=index, **data)
            for index, data in enumerate(infusions, start=1)
        )

    @transaction.atomic
    def create(self, validated_data):
        infusions = validated_data.pop("infusions", [])
        session = BrewSession.objects.create(**validated_data)
        self._write_infusions(session, infusions)
        return session

    @transaction.atomic
    def update(self, instance, validated_data):
        infusions = validated_data.pop("infusions", None)
        instance = super().update(instance, validated_data)
        if infusions is not None:
            self._write_infusions(instance, infusions)
        return instance
