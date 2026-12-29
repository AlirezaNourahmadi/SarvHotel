from django.core.exceptions import ValidationError
from rest_framework import generics, serializers
from rest_framework.response import Response
from drf_spectacular.utils import extend_schema
from .models import SimulatedPayment
from .simulation import simulate


class SimulationInput(serializers.Serializer):
    request_id = serializers.UUIDField()
    outcome = serializers.ChoiceField(choices=["pending", "paid", "failed"])


class SimulationResult(serializers.ModelSerializer):
    class Meta:
        model = SimulatedPayment
        fields = ["booking_id", "amount_toman", "state"]


class SimulatePayment(generics.GenericAPIView):
    serializer_class = SimulationInput

    @extend_schema(responses=SimulationResult)
    def post(self, request, booking_id):
        form = self.get_serializer(data=request.data)
        form.is_valid(raise_exception=True)
        try:
            payment = simulate(request.user, booking_id, **form.validated_data)
        except ValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        return Response(SimulationResult(payment).data)
