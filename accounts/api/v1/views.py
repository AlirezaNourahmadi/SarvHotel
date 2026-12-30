from django.conf import settings
from django.contrib.auth import get_user_model, password_validation
from django.contrib.auth.models import Group
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoError
from django.core.mail import send_mail
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import generics, permissions, serializers, viewsets
from rest_framework.decorators import action, api_view
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.views import TokenObtainPairView

from .serializers import PersonalDetails
from accounts.api.v1.permissions import ManagerOnly, grants, allowed
from accounts.models import Guest, RoleChange
from procurement.models import Supplier
from staff.models import WorkTask

from .serializers import (
    AccountSummary,
    Address,
    RegisterSerializer,
    ResetInput,
    RoleChoice,
)


class Registration(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]


from .portals import PortalLogin
class Login(TokenObtainPairView):
    serializer_class = PortalLogin
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "sign_in"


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


@extend_schema(
    responses=inline_serializer(
        name="CurrentAccount",
        fields={
            "id": serializers.IntegerField(),
            "is_supervisor": serializers.BooleanField(),
            "username": serializers.CharField(),
            "display_name": serializers.CharField(), "grants":serializers.ListField(child=serializers.CharField()),
            "is_manager": serializers.BooleanField(),
            "is_site_admin": serializers.BooleanField(),
            "is_staff": serializers.BooleanField(),
            "is_reception": serializers.BooleanField(),
            "is_supplier": serializers.BooleanField(),
            "is_cleaner": serializers.BooleanField(),
            "is_provider": serializers.BooleanField(),
        },
    )
)
@api_view(["GET"])
def current_account(request):
    u = request.user
    return Response(
        {
            "id": u.pk,
            "is_supervisor": u.is_staff
            and u.groups.filter(name="supervisors").exists(),
            "username": u.username,
            "grants":sorted(grants(u)), "display_name": u.get_full_name() or u.username,
            "is_manager": u.is_manager,
            "is_site_admin": u.is_superuser,
            "is_staff": u.is_staff,
            "is_reception": u.is_staff
            and u.groups.filter(name="receptionists").exists(),
            "is_cleaner": u.is_staff and u.groups.filter(name="cleaners").exists(),
            "is_provider": u.is_staff and u.groups.filter(name="service providers").exists(),
            "is_supplier": Supplier.objects.filter(account=u).exists(),
        }
    )


class AccountManagement(viewsets.ReadOnlyModelViewSet):
    def get_permissions(self):
        if self.action in ("list","retrieve") and allowed(self.request.user,"accounts.r"): return []
        return super().get_permissions()
    queryset = Guest.objects.order_by("username")
    serializer_class = AccountSummary
    permission_classes = [ManagerOnly]

    @extend_schema(request=RoleChoice, responses=AccountSummary)
    @action(detail=True, methods=["post"])
    @transaction.atomic
    def role(self, request, pk=None):
        account = get_object_or_404(Guest.objects.select_for_update(), pk=pk)
        if account.pk == request.user.pk or account.is_superuser or Supplier.objects.filter(account=account).exists():
            raise serializers.ValidationError("Select another non-superuser account.")
        form = RoleChoice(data=request.data)
        form.is_valid(raise_exception=True)
        role = form.validated_data["role"]
        if (
            role == "guest"
            and WorkTask.objects.filter(assignee=account)
            .exclude(state="approved")
            .exists()
        ):
            raise serializers.ValidationError(
                "Reassign open work before removing staff access."
            )
        if (
            role not in ("manager", "supervisor")
            and WorkTask.objects.filter(reviewer=account)
            .exclude(state="approved")
            .exists()
        ):
            raise serializers.ValidationError(
                "Reassign open review responsibilities first."
            )
        groups = {
            "receptionist": "receptionists",
            "supervisor": "supervisors",
            "cleaner": "cleaners",
            "service_provider": "service providers",
        }
        previous = (
            "manager"
            if account.is_manager
            else ",".join(
                account.groups.filter(name__in=groups.values()).values_list(
                    "name", flat=True
                )
            )
            or ("staff" if account.is_staff else "guest")
        )
        RoleChange.objects.create(
            actor=request.user, account=account, previous=previous, role=role
        )
        account.access_roles.clear()
        account.groups.remove(*Group.objects.filter(name__in=groups.values()))
        if role in groups:
            account.groups.add(Group.objects.get_or_create(name=groups[role])[0])
        account.is_staff = role != "guest"
        account.is_manager = role == "manager"
        account.save(update_fields=["is_staff", "is_manager"])
        return Response(self.get_serializer(account).data)


class MyProfile(generics.RetrieveUpdateAPIView):
    serializer_class = PersonalDetails
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return self.request.user
