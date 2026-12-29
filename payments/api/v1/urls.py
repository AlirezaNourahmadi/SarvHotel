from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import SimulatePayment

router = SimpleRouter()

urlpatterns = [
    path("bookings/<int:booking_id>/simulated-payment/", SimulatePayment.as_view()),
]
