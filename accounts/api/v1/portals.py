from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from procurement.models import Supplier

GROUPS = {
    "supervisors": "supervisor",
    "receptionists": "receptionist",
    "cleaners": "cleaner",
    "service providers": "provider",
}


def portal_for(user):
    if user.is_manager:
        return "manager"
    if user.is_superuser:
        return "site"
    if Supplier.objects.filter(account=user).exists():
        return "supplier"
    if not user.is_staff:
        return "guest"
    groups = set(user.groups.values_list("name", flat=True))
    return next((role for group, role in GROUPS.items() if group in groups), "staff")


class PortalLogin(TokenObtainPairSerializer):
    portal = serializers.ChoiceField(
        choices=["guest", "site", "manager", "supplier", "staff", *GROUPS.values()],
        default="guest",
    )

    def validate(self, attrs):
        self.portal = attrs.pop("portal")
        return super().validate(attrs)

    def get_token(self, user):
        # Called after authentication but before any outstanding token is created.
        if self.portal != portal_for(user) and not (
            self.portal == "site" and user.is_superuser
        ):
            raise AuthenticationFailed("Wrong portal")
        return super().get_token(user)
