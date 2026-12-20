from django.db.models import Avg, Count, Max, Prefetch, Q
from rest_framework import viewsets
from rest_framework.exceptions import ValidationError

from .models import BrewSession, Infusion, Tea, TeaKind
from .serializers import BrewSessionSerializer, TeaSerializer


def _int_param(request, name: str) -> int | None:
    raw = request.query_params.get(name)
    if raw in (None, ""):
        return None
    try:
        return int(raw)
    except ValueError as exc:
        raise ValidationError({name: "Must be an integer."}) from exc


class TeaViewSet(viewsets.ModelViewSet):
    """The signed-in user's tea shelf.

    Filters: ``?kind=oolong``, ``?search=text``, ``?archived=true|false|all``
    (default hides archived teas).
    """

    serializer_class = TeaSerializer

    def get_queryset(self):
        qs = Tea.objects.filter(owner=self.request.user).annotate(
            session_count=Count("sessions"),
            average_rating=Avg("sessions__rating"),
            last_brewed_at=Max("sessions__brewed_at"),
        )
        params = self.request.query_params
        if self.action == "list":
            archived = params.get("archived", "false").lower()
            if archived in ("true", "1"):
                qs = qs.filter(archived=True)
            elif archived != "all":
                qs = qs.filter(archived=False)
        kind = params.get("kind")
        if kind:
            if kind not in TeaKind.values:
                raise ValidationError({"kind": "Unknown tea kind."})
            qs = qs.filter(kind=kind)
        search = params.get("search", "").strip()
        if search:
            qs = qs.filter(
                Q(name__icontains=search) | Q(origin__icontains=search) | Q(vendor__icontains=search)
            )
        return qs.order_by("archived", "name")

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class BrewSessionViewSet(viewsets.ModelViewSet):
    """The signed-in user's brewing journal.

    Filters: ``?tea=<id>``, ``?min_rating=<1-10>``, ``?search=<text>`` (tea name).
    """

    serializer_class = BrewSessionSerializer

    def get_queryset(self):
        qs = (
            BrewSession.objects.filter(owner=self.request.user)
            .select_related("tea")
            .prefetch_related(Prefetch("infusions", queryset=Infusion.objects.order_by("position")))
        )
        tea = _int_param(self.request, "tea")
        if tea is not None:
            qs = qs.filter(tea_id=tea)
        min_rating = _int_param(self.request, "min_rating")
        if min_rating is not None:
            qs = qs.filter(rating__gte=min_rating)
        search = self.request.query_params.get("search", "").strip()
        if search:
            qs = qs.filter(tea__name__icontains=search)
        return qs

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)
