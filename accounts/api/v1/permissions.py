from rest_framework import permissions


class ManagerOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.is_manager


RESOURCES = {
    "rooms": "crud",
    "amenities": "crud",
    "images": "crud",
    "staff": "crud",
    "class-items": "crud",
    "stock": "crud",
    "contracts": "crud",
    "payments": "cr",
    "performance": "r",
    "tasks": "cru",
    "reception":"ru","services":"ru","orders":"cru","finance":"r","charges":"cru",
    "accounts": "r",
    "suppliers": "cr",
}


def grants(user):
    if not user.is_authenticated or not user.is_staff:
        return set()
    return {
        key
        for group in user.access_roles.values_list("grants", flat=True)
        for key in group
    }


def allowed(user, key):
    return user.is_authenticated and (user.is_manager or key in grants(user))


class Delegated(permissions.BasePermission):
    def has_permission(self, request, view):
        op = {
            "GET": "r",
            "HEAD": "r",
            "OPTIONS": "r",
            "POST": "c",
            "PATCH": "u",
            "PUT": "u",
            "DELETE": "d",
        }.get(request.method)
        return bool(
            op
            and op in RESOURCES[view.resource]
            and allowed(request.user, view.resource + "." + op)
        )
