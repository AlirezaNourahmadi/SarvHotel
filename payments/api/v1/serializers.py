from rest_framework import serializers

from payments.models import SimulatedPayment


class SimulationInput(serializers.Serializer):
    request_id = serializers.UUIDField()
    outcome = serializers.ChoiceField(choices=["pending", "paid", "failed"])


class SimulationResult(serializers.ModelSerializer):
    class Meta:
        model = SimulatedPayment
        fields = ["booking_id", "amount_toman", "state"]
