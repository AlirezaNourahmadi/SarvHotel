from accounts.api.v1.permissions import allowed
from rest_framework import permissions


def is_reception(actor):
    return actor.is_authenticated and (
        actor.is_manager
        or (actor.is_staff and actor.groups.filter(name="receptionists").exists())
    )


class ReceptionPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        return is_reception(request.user) or allowed(request.user,"reception.r" if request.method in permissions.SAFE_METHODS else "reception.u")
