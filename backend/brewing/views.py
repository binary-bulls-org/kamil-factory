from django.db.models import Avg, Count, Max, Prefetch, Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError

from .exports import build_sessions_csv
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

    Filters: ``?tea=<id>``, ``?min_rating=<1-10>``.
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
        return qs

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @action(detail=False, methods=["get"], url_path="export")
    def export(self, request):
        """CSV of the user's brews; ``?tea=<id>`` limits it to one of their teas."""
        qs = (
            BrewSession.objects.filter(owner=request.user)
            .select_related("tea")
            .prefetch_related(Prefetch("infusions", queryset=Infusion.objects.order_by("position")))
            .order_by("-brewed_at", "-id")
        )
        tea = _int_param(request, "tea")
        if tea is not None:
            get_object_or_404(Tea, owner=request.user, pk=tea)
            qs = qs.filter(tea_id=tea)
        response = HttpResponse("﻿" + build_sessions_csv(qs), content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = 'attachment; filename="czarka-brews.csv"'
        return response
