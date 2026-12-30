from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from accounts.models import Guest

User = get_user_model()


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


class AccountSummary(serializers.ModelSerializer):
    class Meta:
        model = Guest
        fields = ["id", "username", "first_name", "last_name", "is_staff", "is_manager"]


class RoleChoice(serializers.Serializer):
    role = serializers.ChoiceField(
        choices=[
            "guest",
            "staff",
            "receptionist",
            "cleaner",
            "service_provider",
            "supervisor",
            "manager",
        ]
    )


class Address(serializers.Serializer):
    email = serializers.EmailField()


class ResetInput(serializers.Serializer):
    uid = serializers.CharField(max_length=100)
    token = serializers.CharField(max_length=150)
    password = serializers.CharField(write_only=True, max_length=256)


class PersonalDetails(serializers.ModelSerializer):
    phone_number = serializers.RegexField(r"^\+?[0-9]{7,14}$", allow_blank=True, required=False)
    address = serializers.CharField(max_length=350, allow_blank=True, required=False)

    class Meta:
        model = User
        fields = ("first_name", "last_name", "phone_number", "address")
