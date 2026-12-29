from rest_framework import serializers


class AvailabilityQuery(serializers.Serializer):
    arrival = serializers.DateField(required=False)
    departure = serializers.DateField(required=False)
    capacity = serializers.IntegerField(min_value=1, required=False)

    def validate(self, attrs):
        start, end = attrs.get("arrival"), attrs.get("departure")
        if bool(start) != bool(end) or (start and start >= end):
            raise serializers.ValidationError(
                "Supply both dates with departure after arrival."
            )
        return attrs
