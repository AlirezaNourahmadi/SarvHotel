from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from rooms.models import Room
from .models import Booking


@transaction.atomic
def reserve(guest, room_id, arrival, departure):
    room = Room.objects.select_for_update().get(pk=room_id)
    if (
        arrival < timezone.localdate(timezone=ZoneInfo("Asia/Tehran"))
        or departure <= arrival
    ):
        raise ValidationError("تاریخ رزرو معتبر نیست.")
    overlaps = Booking.objects.filter(
        room=room,
        cancelled_at__isnull=True,
        check_in__lt=departure,
        check_out__gt=arrival,
    )
    if not room.is_available or overlaps.exists():
        raise ValidationError("اتاق برای این تاریخ در دسترس نیست.")
    rate = room.price_per_night
    if rate is not None and rate < 0:
        raise ValidationError("Invalid room rate.")
    total = None if rate is None else rate * (departure - arrival).days
    return Booking.objects.create(
        quoted_total_toman=total,
        guest=guest,
        room=room,
        check_in=arrival,
        check_out=departure,
    )


@transaction.atomic
def cancel(guest, booking_id):
    booking = Booking.objects.select_for_update().get(pk=booking_id, guest=guest)
    if booking.cancelled_at:
        return booking
    arrival = datetime.combine(booking.check_in, time(14), ZoneInfo("Asia/Tehran"))
    if timezone.now() > arrival - timedelta(hours=24):
        raise ValidationError("مهلت لغو آنلاین پایان یافته است.")
    from payments.simulation import reverse_simulated_payment

    reverse_simulated_payment(booking)
    booking.cancelled_at = timezone.now()
    booking.save(update_fields=["cancelled_at"])
    return booking
