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


from accounts.api.v1.serializers import RegisterSerializer
from procurement.models import Supplier


class SupplierSerializer(RegisterSerializer):
    company = serializers.CharField(max_length=150)
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField(required=True)

    class Meta:
        model = Supplier
        fields = ("id", "company", "username", "email", "password")

    def validate_username(self, value):
        from accounts.models import Guest
        from django.contrib.auth.validators import UnicodeUsernameValidator

        UnicodeUsernameValidator()(value)
        if Guest.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("Username already exists.")
        return value

    def create(self, validated_data):
        from django.db import IntegrityError, transaction
        from accounts.models import Guest

        company = validated_data.pop("company")
        try:
            with transaction.atomic():
                user = Guest.objects.create_user(**validated_data)
                return Supplier.objects.create(account=user, company=company)
        except IntegrityError as error:
            raise serializers.ValidationError("Account already in use.") from error

    def to_representation(self, instance):
        return {
            "id": instance.pk,
            "company": instance.company,
            "username": instance.account.username,
            "email": instance.account.email,
        }
