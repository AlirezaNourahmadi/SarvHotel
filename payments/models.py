from django.db import models
from bookings.models import Booking


class Payment(models.Model):
    PAYMENT_METHODS = [
        ("CRD", "Credit Card"),
        ("CASH", "Cash"),
        ("PAY", "PayPal"),
    ]

    booking = models.OneToOneField(Booking, on_delete=models.PROTECT)
    amount = models.DecimalField(max_digits=8, decimal_places=2)
    payment_method = models.CharField(max_length=4, choices=PAYMENT_METHODS)
    paid_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Payment for Booking ID {self.booking.id}"


class SimulatedPayment(models.Model):
    class State(models.TextChoices):
        PENDING = "pending"
        FAILED = "failed"
        PAID = "paid"
        REFUNDED = "refunded"
        VOID = "void"

    booking = models.OneToOneField(Booking, on_delete=models.PROTECT)
    amount_toman = models.PositiveBigIntegerField()
    state = models.CharField(max_length=10, choices=State, default=State.PENDING)
    updated_at = models.DateTimeField(auto_now=True)


class SimulationEvent(models.Model):
    payment = models.ForeignKey(SimulatedPayment, on_delete=models.PROTECT)
    request_id = models.UUIDField(unique=True)
    outcome = models.CharField(max_length=10, choices=SimulatedPayment.State)
    created_at = models.DateTimeField(auto_now_add=True)


class GuestCharge(models.Model):
    booking = models.ForeignKey(Booking, on_delete=models.PROTECT, related_name="charges")
    created_by = models.ForeignKey("accounts.Guest", on_delete=models.PROTECT)
    description = models.CharField(max_length=180)
    amount_toman = models.PositiveBigIntegerField()
    request_id = models.UUIDField(unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    voided_at = models.DateTimeField(null=True)
    voided_by = models.ForeignKey("accounts.Guest", on_delete=models.PROTECT,
                                  null=True, related_name="voided_charges")
