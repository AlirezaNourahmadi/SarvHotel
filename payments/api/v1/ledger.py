from datetime import timedelta

from django.db import transaction
from django.db.models import Case, Count, Sum, Value, When
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.api.v1.permissions import ManagerOnly, allowed
from bookings.models import Booking
from payments.models import GuestCharge, SimulatedPayment
from procurement.models import PurchaseOrder
from .serializers import ChargeSerializer, FinanceRow


class Charges(mixins.ListModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    serializer_class = ChargeSerializer

    def get_permissions(self):
        if self.action=="list" or allowed(self.request.user,{"create":"charges.c","void":"charges.u"}.get(self.action,"")): return [IsAuthenticated()]
        return [ManagerOnly()]

    def get_queryset(self):
        rows = GuestCharge.objects.order_by("-created_at")
        user = self.request.user
        if not user.is_authenticated:
            return rows.none()
        return rows if allowed(user,"charges.r") else rows.filter(booking__guest=user)

    @transaction.atomic
    def create(self, request):
        form = self.get_serializer(data=request.data)
        form.is_valid(raise_exception=True)
        values = form.validated_data
        stay = get_object_or_404(
            Booking.objects.select_for_update(), pk=values["booking"].pk
        )
        if not stay.arrived_at or stay.departed_at or stay.cancelled_at:
            raise serializers.ValidationError("An active checked-in stay is required.")
        charge, created = GuestCharge.objects.get_or_create(
            request_id=values["request_id"],
            defaults={**values, "created_by": request.user},
        )
        if charge.created_by_id != request.user.pk or any(
            getattr(charge, key) != value for key, value in values.items()
        ):
            raise serializers.ValidationError("Request ID is already in use.")
        return Response(
            self.get_serializer(charge).data, status=201 if created else 200
        )

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def void(self, request, pk=None):
        charge = get_object_or_404(GuestCharge.objects.select_for_update(), pk=pk)
        if not charge.voided_at:
            charge.voided_by = request.user
            charge.voided_at = timezone.now()
            charge.save(update_fields=["voided_by", "voided_at"])
        return Response(self.get_serializer(charge).data)


class FinanceRead(ManagerOnly):
    def has_permission(self,request,view): return allowed(request.user,"finance.r")

@extend_schema(responses=FinanceRow(many=True))
@api_view(["GET"])
@permission_classes([FinanceRead])
def financial_report(request):
    days = request.query_params.get("days", "7")
    if days not in ("1", "7", "30"):
        raise serializers.ValidationError("Invalid period")
    start = timezone.now() - timedelta(days=int(days))
    entries = []
    for category, rows, key in [
        (
            "charge",
            GuestCharge.objects.filter(created_at__gte=start).annotate(
                status=Case(
                    When(voided_at__isnull=True, then=Value("recorded")),
                    default=Value("void"),
                )
            ),
            "status",
        ),
        ("simulation", SimulatedPayment.objects.filter(updated_at__gte=start), "state"),
        ("procurement", PurchaseOrder.objects.filter(created_at__gte=start), "status"),
    ]:
        groups = (
            rows.order_by()
            .values(key)
            .annotate(total=Sum("amount_toman"), count=Count("pk"))
        )
        entries.extend(
            dict(
                category=category,
                state=r[key],
                amount_toman=r["total"],
                count=r["count"],
            )
            for r in groups
        )
    return Response(entries)
