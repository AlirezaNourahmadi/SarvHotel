from rest_framework import generics, permissions, viewsets

from rooms.models import Room
from .serializers import RegisterSerializer, RoomSerializer


from .availability import AvailabilityQuery


class RoomDirectory(viewsets.ReadOnlyModelViewSet):
    queryset = Room.objects.prefetch_related("amenities", "images").order_by("id")
    serializer_class = RoomSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        rows = super().get_queryset()
        if self.action != "list":
            return rows
        form = AvailabilityQuery(data=self.request.query_params)
        form.is_valid(raise_exception=True)
        filters = form.validated_data
        if "capacity" in filters:
            rows = rows.filter(capacity__gte=filters["capacity"])
        if "arrival" in filters:
            conflicts = Booking.objects.filter(
                cancelled_at__isnull=True,
                check_in__lt=filters["departure"],
                check_out__gt=filters["arrival"],
            )
            rows = rows.filter(is_available=True).exclude(
                pk__in=conflicts.values("room_id")
            )
        return rows


class Registration(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]


from django.core.exceptions import ValidationError as DomainError
from rest_framework import mixins, serializers
from rest_framework.decorators import action
from rest_framework.response import Response

from bookings.models import Booking
from bookings.operations import reserve, cancel
from .serializers import BookingSerializer


class GuestBookings(mixins.CreateModelMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = BookingSerializer

    def get_queryset(self):
        if not self.request.user.is_authenticated:
            return Booking.objects.none()
        return (
            Booking.objects.select_related("simulatedpayment", "room")
            .filter(guest=self.request.user)
            .order_by("-created_at")
        )

    def perform_create(self, serializer):
        data = serializer.validated_data
        try:
            serializer.instance = reserve(
                self.request.user, data["room"].pk, data["check_in"], data["check_out"]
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
