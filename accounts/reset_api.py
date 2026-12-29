from django.contrib.auth import get_user_model, password_validation
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoError
from django.core.mail import send_mail
from django.conf import settings
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from rest_framework import generics, permissions, serializers
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.views import TokenObtainPairView


class Login(TokenObtainPairView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "sign_in"


class Address(serializers.Serializer):
    email = serializers.EmailField()


class ResetRequest(generics.GenericAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = Address
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "reset"

    def post(self, request):
        form = self.get_serializer(data=request.data)
        form.is_valid(raise_exception=True)
        for user in get_user_model().objects.filter(
            is_active=True, email__iexact=form.validated_data["email"]
        ):
            if user.has_usable_password():
                uid = urlsafe_base64_encode(force_bytes(user.pk))
                token = default_token_generator.make_token(user)
                send_mail(
                    "Sarv House password reset",
                    f"{settings.PUBLIC_WEB_ORIGIN}/reset?uid={uid}&token={token}",
                    settings.DEFAULT_FROM_EMAIL,
                    [user.email],
                )
        return Response(status=202)


class ResetInput(serializers.Serializer):
    uid = serializers.CharField(max_length=100)
    token = serializers.CharField(max_length=150)
    password = serializers.CharField(write_only=True, max_length=256)


class ResetConfirm(generics.GenericAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = ResetInput
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "reset"

    def post(self, request):
        form = self.get_serializer(data=request.data)
        form.is_valid(raise_exception=True)
        data = form.validated_data
        from django.db import transaction

        with transaction.atomic():
            try:
                pk = int(urlsafe_base64_decode(data["uid"]))
                user = (
                    get_user_model()
                    .objects.select_for_update()
                    .get(pk=pk, is_active=True)
                )
            except (
                ValueError,
                TypeError,
                OverflowError,
                get_user_model().DoesNotExist,
            ):
                user = None
            if not user or not default_token_generator.check_token(user, data["token"]):
                raise serializers.ValidationError("Invalid or expired reset link.")
            try:
                password_validation.validate_password(data["password"], user)
            except DjangoError as exc:
                raise serializers.ValidationError(exc.messages) from exc
            user.set_password(data["password"])
            user.save(update_fields=["password"])
        return Response(status=204)
