from uuid import uuid4

from django.core.exceptions import ValidationError
from django.db import transaction
from django.shortcuts import get_object_or_404

from bookings.models import Booking
from .models import Payment, SimulatedPayment, SimulationEvent

State = SimulatedPayment.State


@transaction.atomic
def simulate(guest, booking_id, request_id, outcome):
    booking = get_object_or_404(
        Booking.objects.select_for_update(), pk=booking_id, guest=guest
    )
    if outcome not in (State.PENDING, State.PAID, State.FAILED):
        raise ValidationError("Unsupported simulated outcome.")
    duplicate = (
        SimulationEvent.objects.select_related("payment")
        .filter(request_id=request_id)
        .first()
    )
    if duplicate:
        if duplicate.payment.booking_id != booking.pk or duplicate.outcome != outcome:
            raise ValidationError("Request identifier already used.")
        return duplicate.payment
    if booking.cancelled_at or booking.quoted_total_toman is None:
        raise ValidationError("Booking is cancelled or has no recorded quote.")
    if Payment.objects.filter(booking=booking).exists():
        raise ValidationError("This stay already has a legacy payment.")
    payment, _ = SimulatedPayment.objects.get_or_create(
        booking=booking, defaults={"amount_toman": booking.quoted_total_toman}
    )
    if payment.state in (State.PAID, State.REFUNDED, State.VOID):
        raise ValidationError("Payment is closed.")
    payment.state = outcome
    payment.save(update_fields=["state", "updated_at"])
    SimulationEvent.objects.create(
        payment=payment, request_id=request_id, outcome=outcome
    )
    return payment


def reverse_simulated_payment(booking):
    """Called while holding the booking lock inside the cancellation transaction."""
    payment = SimulatedPayment.objects.filter(booking=booking).first()
    if payment:
        payment.state = State.REFUNDED if payment.state == State.PAID else State.VOID
        payment.save(update_fields=["state", "updated_at"])
        SimulationEvent.objects.create(
            payment=payment, request_id=uuid4(), outcome=payment.state
        )
