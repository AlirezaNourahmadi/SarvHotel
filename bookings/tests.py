from datetime import date

from django.test import TestCase
from django.core.exceptions import ValidationError
from accounts.models import Guest
from payments.models import Payment
from rooms.models import Room
from .operations import reserve, cancel


class ReservationTests(TestCase):
    def test_valid_stay(self):
        guest = Guest.objects.create_user(username="date-test")
        room = Room.objects.create(room_type="suite_city")
        stay = reserve(guest, room.pk, date(2090, 1, 1), date(2090, 1, 2))
        self.assertEqual((stay.check_out - stay.check_in).days, 1)

    def test_checkout_must_follow_arrival(self):
        guest = Guest.objects.create_user(username="date-test")
        room = Room.objects.create(room_type="suite_city")
        for day in (1, 2):
            with self.subTest(day=day), self.assertRaises(ValidationError):
                reserve(guest, room.pk, date(2090, 1, 2), date(2090, 1, day))


    def test_overlap_adjacent_stays_and_cancellation(self):
        guest = Guest.objects.create_user(username="example")
        room = Room.objects.create(room_type="suite_city")
        arrival, departure = date(2090, 1, 1), date(2090, 1, 3)
        booking = reserve(guest, room.pk, arrival, departure)
        payment = Payment.objects.create(
            booking=booking, amount=100, payment_method="CASH"
        )
        with self.assertRaises(ValidationError):
            reserve(guest, room.pk, arrival, departure)
        reserve(guest, room.pk, departure, date(2090, 1, 4))
        cancel(guest, booking.pk)
        payment.refresh_from_db()
        reserve(guest, room.pk, arrival, departure)


from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest import skipUnless
from django.db import connection, connections
from django.test import TransactionTestCase


@skipUnless(connection.vendor == "postgresql", "Requires PostgreSQL row locking")
class ConcurrentReservationTests(TransactionTestCase):
    def test_only_one_guest_secures_room(self):
        guests = [Guest.objects.create_user(username=f"guest{i}") for i in range(2)]
        room = Room.objects.create(room_type="suite_city")
        start = Barrier(2)

        def compete(guest):
            try:
                start.wait(timeout=5)
                reserve(guest, room.pk, date(2090, 3, 1), date(2090, 3, 2))
                return True
            except ValidationError:
                return False
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            self.assertCountEqual(pool.map(compete, guests), [True, False])
        self.assertEqual(room.booking_set.count(), 1)


@skipUnless(
    connection.vendor == "postgresql", "Requires PostgreSQL exclusion constraint"
)
class DirectWriteProtection(TestCase):
    def test_overlapping_admin_or_import_write_fails(self):
        from django.db import IntegrityError, transaction
        from .models import Booking

        guest = Guest.objects.create_user(username="imported")
        room = Room.objects.create(room_type="suite_city")
        fields = dict(
            room=room,
            guest=guest,
            check_in=date(2090, 1, 1),
            check_out=date(2090, 1, 4),
        )
        Booking.objects.create(**fields)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Booking.objects.create(**fields)


class AvailabilityTests(TestCase):
    def test_calendar_excludes_conflicts_and_accepts_adjacent_stays(self):
        room = Room.objects.create(room_type="suite_city", price_per_night=1500000)
        guest = Guest.objects.create_user(username="booker")
        reserve(guest, room.pk, date(2090, 2, 1), date(2090, 2, 3))
        base = "/api/v1/rooms/"
        self.assertEqual(
            self.client.get(
                base, {"arrival": "2090-02-02", "departure": "2090-02-03"}
            ).json(),
            [],
        )
        self.assertEqual(
            self.client.get(
                base, {"arrival": "2090-02-03", "departure": "2090-02-05"}
            ).json()[0]["id"],
            room.pk,
        )
        self.assertEqual(
            self.client.get(base, {"arrival": "2090-02-03"}).status_code, 400
        )
