from rest_framework import serializers

from procurement.models import PurchaseOrder
from accounts.models import Guest


class OrderSerializer(serializers.ModelSerializer):
    buyer = serializers.PrimaryKeyRelatedField(
        queryset=Guest.objects.filter(is_active=True, is_staff=True), required=False
    )
    budget_toman = serializers.IntegerField(
        min_value=1, max_value=10**14, required=False
    )
    amount_toman = serializers.IntegerField(min_value=1, max_value=10**14)
    company = serializers.CharField(source="supplier.company", read_only=True)
    buyer_name = serializers.SerializerMethodField()
    creator = serializers.SerializerMethodField()

    def get_creator(self, obj) -> str:
        return obj.created_by.get_full_name() or obj.created_by.username

    def get_buyer_name(self, obj) -> str:
        return (obj.buyer.get_full_name() or obj.buyer.username) if obj.buyer else ""

    def validate(self, attrs):
        actor = self.context["request"].user
        if not actor.is_manager and (
            attrs.get("buyer", actor) != actor or "budget_toman" in attrs
        ):
            raise serializers.ValidationError(
                "Only managers can allocate a budget or delegate buying."
            )
        attrs.setdefault("buyer", actor)
        if attrs.get("budget_toman", attrs["amount_toman"]) < attrs["amount_toman"]:
            raise serializers.ValidationError("مبلغ سفارش از بودجه بیشتر است")
        return attrs

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if not self.context["request"].user.is_staff:
            for field in ("buyer", "budget_toman", "creator", "buyer_name"):
                data.pop(field, None)
        return data

    class Meta:
        model = PurchaseOrder
        fields = (
            "id",
            "supplier",
            "buyer",
            "budget_toman",
            "buyer_name",
            "creator",
            "company",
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
