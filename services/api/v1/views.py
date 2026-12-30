from accounts.api.v1.permissions import allowed
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from accounts.models import Guest
from bookings.models import Booking
from services.models import Service

from .serializers import StayServiceSerializer


class StayServices(mixins.CreateModelMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = StayServiceSerializer

    def get_queryset(self):
        actor = self.request.user
        rows = Service.objects.order_by("-requested_at")
        if not actor.is_authenticated:
            return rows.none()
        if allowed(actor,"services.r"):
            return rows
        if actor.is_staff:
            return rows.filter(assigned_to=actor)
        return rows.filter(booking__guest=actor)

    @transaction.atomic
    def perform_create(self, serializer):
        booking = serializer.validated_data.get("booking")
        stay = get_object_or_404(
            Booking.objects.select_for_update(),
            pk=getattr(booking, "pk", None),
            **({} if self.request.user.is_manager else {"guest":self.request.user}),
        )
        if stay.cancelled_at or stay.departed_at or stay.check_out < timezone.localdate():
            raise serializers.ValidationError("Stay is closed.")
        serializer.save(room=stay.room)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def assign(self, request, pk=None):
        if not allowed(request.user,"services.u"):
            raise PermissionDenied()
        service = get_object_or_404(Service.objects.select_for_update(), pk=pk)
        worker = get_object_or_404(
            Guest, pk=request.data.get("assignee"), is_staff=True, is_active=True
        )
        if service.done:
            raise serializers.ValidationError("Service is complete.")
        service.assigned_to = worker
        service.save(update_fields=["assigned_to"])
        return Response(self.get_serializer(service).data)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def complete(self, request, pk=None):
        service = get_object_or_404(self.get_queryset().select_for_update(), pk=pk)
        if not allowed(request.user,"services.u") and not (
            request.user.is_staff and service.assigned_to_id == request.user.pk
        ):
            raise PermissionDenied()
        if not service.done:
            service.done = True
            service.completed_at = timezone.now()
            service.save(update_fields=["done", "completed_at"])
        return Response(self.get_serializer(service).data)
