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
