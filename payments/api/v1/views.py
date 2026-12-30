from django.core.exceptions import ValidationError
from drf_spectacular.utils import extend_schema
from rest_framework import generics, serializers
from rest_framework.response import Response

from payments.simulation import simulate

from .serializers import SimulationInput, SimulationResult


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
