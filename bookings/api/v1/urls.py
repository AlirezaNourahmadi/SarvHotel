from rest_framework.routers import SimpleRouter

from .views import FrontDesk, GuestBookings

router = SimpleRouter()
router.register("reception", FrontDesk, basename="front-desk")
router.register("bookings", GuestBookings, basename="booking")
urlpatterns = []
