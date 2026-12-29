from rest_framework import serializers

from procurement.models import PurchaseOrder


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
