def user_roles(request):
    user = request.user
    authenticated = user.is_authenticated
    staff = authenticated and user.is_staff
    manager = authenticated and user.is_manager
    return {
        "user_roles": {
            "is_manager": manager,
            "is_staff": staff,
            "is_guest": authenticated and not (staff or manager),
            "is_anonymous": not authenticated,
        }
    }
