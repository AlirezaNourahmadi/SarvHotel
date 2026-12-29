from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from zoneinfo import ZoneInfo
from rest_framework import permissions, serializers, mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from drf_spectacular.utils import extend_schema
from accounts.models import Guest
from bookings.models import Booking
from services.models import Service
from reviews.models import Review
from .serializers import BookingSerializer, ReviewSerializer


def is_reception(actor):
    return actor.is_authenticated and (
        actor.is_manager
        or (actor.is_staff and actor.groups.filter(name="receptionists").exists())
    )


class ReceptionPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        return is_reception(request.user)


class FrontDesk(viewsets.ReadOnlyModelViewSet):
    queryset = Booking.objects.select_related("simulatedpayment", "room").order_by(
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


class StayServiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Service
        fields = [
            "id",
            "booking",
            "service_type",
            "description",
            "assigned_to",
            "completed_at",
            "done",
        ]
        read_only_fields = ["assigned_to", "completed_at", "done"]


class StayServices(mixins.CreateModelMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = StayServiceSerializer

    def get_queryset(self):
        actor = self.request.user
        rows = Service.objects.order_by("-requested_at")
        if not actor.is_authenticated:
            return rows.none()
        if actor.is_manager:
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
            guest=self.request.user,
        )
        if stay.cancelled_at or stay.departed_at:
            raise serializers.ValidationError("Stay is closed.")
        serializer.save(room=stay.room)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def assign(self, request, pk=None):
        if not request.user.is_manager:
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
        if not request.user.is_manager and not (
            request.user.is_staff and service.assigned_to_id == request.user.pk
        ):
            raise PermissionDenied()
        if not service.done:
            service.done = True
            service.completed_at = timezone.now()
            service.save(update_fields=["done", "completed_at"])
        return Response(self.get_serializer(service).data)


class StayReviews(mixins.CreateModelMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = ReviewSerializer

    def get_queryset(self):
        actor = self.request.user
        if not actor.is_authenticated:
            return Review.objects.none()
        return Review.objects.filter(guest=actor).order_by("-created_at")

    def perform_create(self, serializer):
        room = serializer.validated_data["room"]
        if not Booking.objects.filter(
            room=room,
            guest=self.request.user,
            departed_at__isnull=False,
            cancelled_at__isnull=True,
        ).exists():
            raise serializers.ValidationError("Reviews require a completed stay.")
        serializer.save(guest=self.request.user)
