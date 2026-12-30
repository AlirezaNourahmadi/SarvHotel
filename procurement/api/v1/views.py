from django.db import transaction
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from procurement.models import PurchaseOrder

from .serializers import OrderSerializer


class PurchaseOrders(mixins.CreateModelMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = OrderSerializer

    def get_queryset(self):
        rows = PurchaseOrder.objects.select_related("buyer","created_by","supplier").order_by("-created_at")
        actor = self.request.user
        if not actor.is_authenticated:
            return rows.none()
        if allowed(actor,"orders.r"):
            return rows
        return rows.filter(supplier__account=actor)

    def create(self, request, *args, **kwargs):
        if not allowed(request.user,"orders.c"):
            raise PermissionDenied()
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def advance(self, request, pk=None):
        order = self.get_queryset().select_for_update(of=("self",)).filter(pk=pk).first()
        if order is None:
            from rest_framework.exceptions import NotFound

            raise NotFound()
        states = PurchaseOrder.Status
        desired = request.data.get("status")
        if desired in (states.ACCEPTED, states.DELIVERED):
            if order.supplier.account_id != request.user.pk:
                raise PermissionDenied()
        elif desired == states.RECEIVED:
            if not allowed(request.user,"orders.u"):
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


from accounts.api.v1.permissions import ManagerOnly, Delegated, allowed
from procurement.models import Supplier
from .serializers import SupplierSerializer


class Suppliers(
    mixins.CreateModelMixin, mixins.ListModelMixin, viewsets.GenericViewSet
):
    resource="suppliers"
    permission_classes = [Delegated]
    serializer_class = SupplierSerializer
    queryset = Supplier.objects.select_related("account").order_by("company", "pk")
