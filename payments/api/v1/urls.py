from django.urls import path
from rest_framework.routers import SimpleRouter

from .ledger import Charges, financial_report
from .views import SimulatePayment

router = SimpleRouter()
router.register("charges", Charges, basename="charge")

urlpatterns = [
    path("management/finance/", financial_report),
    path("bookings/<int:booking_id>/simulated-payment/", SimulatePayment.as_view()),
]
