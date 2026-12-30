from rest_framework import serializers

from payments.models import SimulatedPayment


class SimulationInput(serializers.Serializer):
    request_id = serializers.UUIDField()
    outcome = serializers.ChoiceField(choices=["pending", "paid", "failed"])


class SimulationResult(serializers.ModelSerializer):
    class Meta:
        model = SimulatedPayment
        fields = ["booking_id", "amount_toman", "state"]


from payments.models import GuestCharge


class ChargeSerializer(serializers.ModelSerializer):
    amount_toman = serializers.IntegerField(min_value=1, max_value=10**12)
    request_id = serializers.UUIDField(write_only=True)

    class Meta:
        model = GuestCharge
        fields = [
            "id",
            "booking",
            "description",
            "amount_toman",
            "created_at",
            "voided_at",
            "request_id",
        ]
        read_only_fields = ["created_at", "voided_at"]


class FinanceRow(serializers.Serializer):
    category = serializers.CharField()
    state = serializers.CharField()
    amount_toman = serializers.IntegerField()
    count = serializers.IntegerField()
