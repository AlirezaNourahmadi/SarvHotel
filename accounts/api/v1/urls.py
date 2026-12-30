from django.urls import path
from rest_framework.routers import SimpleRouter
from rest_framework_simplejwt.views import TokenBlacklistView, TokenRefreshView

from .views import (
    AccountManagement,
    Login,
    MyProfile,
    Registration,
    ResetConfirm,
    ResetRequest,
    current_account,
)

router = SimpleRouter()
router.register("management/accounts", AccountManagement, basename="manage-account")
urlpatterns = [
    path("me/", current_account),
    path("me/profile/", MyProfile.as_view()),
    path("password/reset/", ResetRequest.as_view()),
    path("password/confirm/", ResetConfirm.as_view()),
    path("register/", Registration.as_view(), name="api-register"),
    path("token/", Login.as_view(), name="token-pair"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("token/logout/", TokenBlacklistView.as_view(), name="token-logout"),
]
