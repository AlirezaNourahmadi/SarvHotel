from datetime import date

from django.test import SimpleTestCase
from bookings.forms import BookingForm


class BookingDateTests(SimpleTestCase):
    def test_valid_stay(self):
        form = BookingForm({"check_in": date(2030, 1, 1), "check_out": date(2030, 1, 2)})
        self.assertTrue(form.is_valid(), form.errors)

    def test_checkout_must_follow_arrival(self):
        for day in (1, 2):
            with self.subTest(day=day):
                form = BookingForm({"check_in": date(2030, 1, 2), "check_out": date(2030, 1, day)})
                self.assertIn("check_out", form.errors)


from django.test import TestCase
from django.core.exceptions import ValidationError
from accounts.models import Guest
from payments.models import Payment
from rooms.models import Room
from .operations import reserve, cancel


class ReservationTests(TestCase):
    def test_overlap_adjacent_stays_and_cancellation(self):
        guest = Guest.objects.create_user(username="example")
        room = Room.objects.create(room_type="suite_city")
        arrival, departure = date(2090, 1, 1), date(2090, 1, 3)
        booking = reserve(guest, room.pk, arrival, departure)
        payment = Payment.objects.create(booking=booking, amount=100, payment_method="CASH")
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
