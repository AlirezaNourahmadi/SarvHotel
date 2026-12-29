from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
from rest_framework import serializers
from bookings.models import Booking
from payments.models import Payment
from reviews.models import Review
from rooms.models import Amenity, Room, RoomImage
from services.models import Service
from staff.models import Staff

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "username", "email", "first_name", "last_name", "is_manager")
        read_only_fields = fields


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ("id", "username", "email", "password")
        read_only_fields = ("id",)

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class AmenitySerializer(serializers.ModelSerializer):
    class Meta:
        model = Amenity
        fields = "__all__"


class RoomImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = RoomImage
        fields = ("id", "image", "caption")


class RoomSerializer(serializers.ModelSerializer):
    images = RoomImageSerializer(many=True, read_only=True)
    amenities = AmenitySerializer(many=True, read_only=True)
    amenity_ids = serializers.PrimaryKeyRelatedField(
        source="amenities",
        queryset=Amenity.objects.all(),
        many=True,
        write_only=True,
        required=False,
    )

    class Meta:
        model = Room
        fields = (
            "id",
            "title",
            "room_type",
            "bed_type",
            "size",
            "capacity",
            "view",
            "description",
            "price_per_night",
            "demo_photo",
            "features",
            "is_available",
            "amenities",
            "amenity_ids",
            "images",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("demo_photo", "created_at", "updated_at")


class BookingSerializer(serializers.ModelSerializer):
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
            "guest",
            "room",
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


class ReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        fields = ("id", "guest", "room", "rating", "comment", "created_at")
        read_only_fields = ("guest", "created_at")


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = ("id", "booking", "amount", "payment_method", "paid_at")
        read_only_fields = fields


class ServiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Service
        fields = "__all__"


class StaffSerializer(serializers.ModelSerializer):
    class Meta:
        model = Staff
        fields = "__all__"
