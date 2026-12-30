from zoneinfo import ZoneInfo

from django.core.exceptions import ValidationError as DomainError
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from bookings.models import Booking
from bookings.operations import cancel, reserve

from .permissions import ReceptionPermission
from .serializers import BookingSerializer


class GuestBookings(mixins.CreateModelMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = BookingSerializer

    def get_queryset(self):
        if not self.request.user.is_authenticated:
            return Booking.objects.none()
        return (
            Booking.objects.select_related("simulatedpayment", "room", "guest")
            .filter(guest=self.request.user)
            .order_by("-created_at")
        )

    def perform_create(self, serializer):
        data = serializer.validated_data
        try:
            serializer.instance = reserve(
                self.request.user,
                data["room"].pk,
                data["check_in"],
                data["check_out"],
                adults=data["adults"],
                child_ages=data.get("child_ages"),
                children=data["children"],
                expected_rate=data.get("expected_rate"),
            )
        except DomainError as exc:
            raise serializers.ValidationError(exc.messages) from exc

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        booking = self.get_object()
        try:
            booking = cancel(request.user, booking.pk)
        except DomainError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        return Response(self.get_serializer(booking).data)


class FrontDesk(viewsets.ReadOnlyModelViewSet):
    queryset = Booking.objects.select_related("simulatedpayment", "room", "guest").order_by(
        "-check_in"
    )
    serializer_class = BookingSerializer
    permission_classes = [ReceptionPermission]

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def arrive(self, request, pk=None):
        stay = get_object_or_404(Booking.objects.select_for_update(), pk=pk)
        today = timezone.localdate(timezone=ZoneInfo("Asia/Tehran"))
        if (
            stay.cancelled_at
            or stay.departed_at
            or not stay.check_in <= today < stay.check_out
        ):
            raise serializers.ValidationError("Stay is outside its arrival window.")
        if not stay.arrived_at:
            stay.arrived_at = timezone.now()
            stay.save(update_fields=["arrived_at"])
        return Response(self.get_serializer(stay).data)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def depart(self, request, pk=None):
        stay = get_object_or_404(Booking.objects.select_for_update(), pk=pk)
        if not stay.arrived_at:
            raise serializers.ValidationError("Check-in is required.")
        if not stay.departed_at:
            stay.departed_at = timezone.now()
            stay.save(update_fields=["departed_at"])
        return Response(self.get_serializer(stay).data)
