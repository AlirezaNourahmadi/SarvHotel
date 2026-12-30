from datetime import timedelta
from decimal import Decimal

from bookings.models import Booking
from rooms.models import Room
from staff.models import TaskEvent


def room_metrics(start, days):
    """Booked room revenue allocation over [start,end), excluding cancelled stays."""
    end = start + timedelta(days=days)
    capacity = Room.objects.filter(is_available=True).count() * days
    sold = 0
    revenue = Decimal(0)
    missing = 0
    stays = Booking.objects.filter(
        cancelled_at__isnull=True,
        room__is_available=True,
        check_in__lt=end,
        check_out__gt=start,
    ).values_list("check_in", "check_out", "quoted_total_toman")
    for arrival, departure, quote in stays.iterator(chunk_size=500):
        nights = (min(departure, end) - max(arrival, start)).days
        sold += nights
        if quote is None:
            missing += 1
        else:
            revenue += Decimal(quote) * nights / (departure - arrival).days
    return {
        "sold_nights": sold,
        "available_nights": capacity,
        "missing_quotes": missing,
        "occupancy_percent": round(sold * 100 / capacity, 2) if capacity else None,
        "booked_adr_toman": round(revenue / sold) if sold and not missing else None,
        "booked_revpar_toman": round(revenue / capacity)
        if capacity and not missing
        else None,
    }


def staff_activity(start, end):
    from django.db.models import Count

    return list(
        TaskEvent.objects.filter(created_at__gte=start, created_at__lt=end)
        .values("actor__username","actor__first_name","actor__last_name", "action")
        .annotate(count=Count("pk"))
        .order_by("actor__username", "action")
    )
