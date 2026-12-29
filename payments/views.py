from uuid import uuid4

from django.contrib.auth.decorators import login_required
from django.core.exceptions import ValidationError
from django.shortcuts import get_object_or_404, render
from bookings.models import Booking
from .simulation import simulate
from .models import SimulatedPayment


@login_required
def payment_view(request, booking_id):
    booking = get_object_or_404(Booking, pk=booking_id, guest=request.user)
    error = ""
    if request.method == "POST":
        try:
            simulate(request.user, booking_id, uuid4(), "paid")
        except ValidationError as exc:
            error = " ".join(exc.messages)
    payment = SimulatedPayment.objects.filter(booking=booking).first()
    return render(
        request,
        "payments/payment_form.html",
        {"booking": booking, "payment": payment, "error": error},
    )
