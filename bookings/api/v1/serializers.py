from django.utils import timezone
from rest_framework import serializers

from bookings.models import Booking


class BookingSerializer(serializers.ModelSerializer):
    guest_name = serializers.SerializerMethodField()

    def get_guest_name(self, obj) -> str:
        return obj.guest.get_full_name() or obj.guest.username

    adults = serializers.IntegerField(default=1, min_value=1, max_value=20)
    child_ages = serializers.ListField(child=serializers.IntegerField(min_value=0,max_value=17),required=False,max_length=20)
    children = serializers.IntegerField(default=0, min_value=0, max_value=20)
    expected_rate = serializers.IntegerField(
        required=False, write_only=True, min_value=0
    )
    simulated_state = serializers.CharField(
        source="simulatedpayment.state", read_only=True, default=None
    )
    room_title = serializers.CharField(
        source="room.title", read_only=True, allow_null=True
    )

    class Meta:
        model = Booking
        fields = (
            "id",
            "guest_name",
            "guest",
            "room",
            "adults",
            "children",
            "child_ages",
            "expected_rate",
            "check_in",
            "check_out",
            "cancelled_at",
            "arrived_at",
            "departed_at",
            "simulated_state",
            "room_title",
            "quoted_total_toman",
            "created_at",
        )
        read_only_fields = (
            "guest",
            "cancelled_at",
            "arrived_at",
            "departed_at",
            "quoted_total_toman",
            "created_at",
        )

    def validate(self, attrs):
        if attrs["check_in"] < timezone.localdate():
            raise serializers.ValidationError(
                {"check_in": "Check-in cannot be in the past."}
            )
        if attrs["check_out"] <= attrs["check_in"]:
            raise serializers.ValidationError(
                {"check_out": "Check-out must be after check-in."}
            )
        return attrs
