from django.db import transaction
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from .models import PurchaseOrder


class OrderSerializer(serializers.ModelSerializer):
    class Meta:
        model = PurchaseOrder
        fields = (
            "id",
            "supplier",
            "description",
            "amount_toman",
            "status",
            "created_at",
        )
        read_only_fields = ("status", "created_at")


class PurchaseOrders(mixins.CreateModelMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = OrderSerializer

    def get_queryset(self):
        rows = PurchaseOrder.objects.order_by("-created_at")
        actor = self.request.user
        if not actor.is_authenticated:
            return rows.none()
        if actor.is_manager:
            return rows
        return rows.filter(supplier__account=actor)

    def create(self, request, *args, **kwargs):
        if not request.user.is_manager:
            raise PermissionDenied()
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def advance(self, request, pk=None):
        order = self.get_queryset().select_for_update().filter(pk=pk).first()
        if order is None:
            from rest_framework.exceptions import NotFound

            raise NotFound()
        states = PurchaseOrder.Status
        desired = request.data.get("status")
        if desired in (states.ACCEPTED, states.DELIVERED):
            if order.supplier.account_id != request.user.pk:
                raise PermissionDenied()
        elif desired == states.RECEIVED:
            if not request.user.is_manager:
                raise PermissionDenied()
        else:
            raise serializers.ValidationError({"status": "Unknown transition."})
        if order.status != desired:
            following = {
                states.ISSUED: states.ACCEPTED,
                states.ACCEPTED: states.DELIVERED,
                states.DELIVERED: states.RECEIVED,
            }
            if following.get(order.status) != desired:
                raise serializers.ValidationError({"status": "Invalid transition."})
            order.status = desired
            order.save(update_fields=["status"])
        return Response(self.get_serializer(order).data)
