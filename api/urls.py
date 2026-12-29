from django.urls import path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenBlacklistView, TokenObtainPairView, TokenRefreshView

from .management_views import AccountManagement, RoomManagement, current_account, dashboard
from .stay_views import FrontDesk, StayReviews, StayServices
from staff.api import Tasks
from payments.api import SimulatePayment
from procurement.api import PurchaseOrders
from .views import Registration, RoomDirectory, GuestBookings

router = DefaultRouter()
router.register("rooms", RoomDirectory)
router.register("management/accounts", AccountManagement, basename="manage-account")
router.register("reception", FrontDesk, basename="front-desk")
router.register("stay-services", StayServices, basename="stay-service")
router.register("reviews", StayReviews, basename="stay-review")
router.register("management/rooms", RoomManagement, basename="manage-room")
router.register("tasks", Tasks, basename="work-task")
router.register("purchase-orders", PurchaseOrders, basename="purchase-order")
router.register("bookings", GuestBookings, basename="booking")
urlpatterns = router.urls + [
    path("bookings/<int:booking_id>/simulated-payment/", SimulatePayment.as_view()),
    path("me/", current_account),
    path("management/dashboard/", dashboard),
    path("register/", Registration.as_view(), name="api-register"),
    path("token/", TokenObtainPairView.as_view(), name="token-pair"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("token/logout/", TokenBlacklistView.as_view(), name="token-logout"),
    path("schema/", SpectacularAPIView.as_view(), name="schema"),
    path("docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="api-docs"),
]
