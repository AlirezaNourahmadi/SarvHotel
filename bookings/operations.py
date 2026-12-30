from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from rooms.models import Room
from .models import Booking


@transaction.atomic
def reserve(
    guest, room_id, arrival, departure, *, adults=1, children=0, child_ages=None, expected_rate=None
):
    room = Room.objects.select_for_update().get(pk=room_id)
    if (
        arrival < timezone.localdate(timezone=ZoneInfo("Asia/Tehran"))
        or departure <= arrival
    ):
        raise ValidationError("تاریخ رزرو معتبر نیست.")
    if (
        adults < 1
        or children < 0
        or adults + children > (room.capacity if room.capacity is not None else 1)
    ):
        raise ValidationError("تعداد مهمانان بیشتر از ظرفیت اتاق است.")
    if expected_rate is not None and expected_rate != room.price_per_night:
        raise ValidationError("قیمت اتاق تغییر کرده است. دوباره جستجو کنید.")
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
    ages = child_ages or []
    if len(ages) != children or any(not 0 <= age <= 17 for age in ages):
        raise ValidationError("سن هر کودک را وارد کنید.")
    extra = sum(age >= 6 for age in ages)
    total = None if rate is None else (rate + extra * (rate // 10)) * (departure - arrival).days
    return Booking.objects.create(
        quoted_total_toman=total,
        adults=adults,
        children=children,
        child_ages=ages,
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
