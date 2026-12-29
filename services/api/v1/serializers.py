from rest_framework import serializers

from services.models import Service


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
