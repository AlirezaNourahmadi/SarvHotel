from datetime import date
from uuid import uuid4

from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import Guest
from bookings.operations import reserve
from rooms.models import Room
from .models import SimulatedPayment, SimulationEvent


class SimulationTests(TestCase):
    def setUp(self):
        self.guest = Guest.objects.create_user(username="traveller")
        room = Room.objects.create(room_type="suite_city", price_per_night=5000000)
        self.booking = reserve(self.guest, room.pk, date(2090, 5, 1), date(2090, 5, 4))
        room.price_per_night = 2
        room.save()
        self.api = APIClient()
        self.api.force_authenticate(self.guest)
        self.url = f"/api/v1/bookings/{self.booking.pk}/simulated-payment/"

    def test_retry_refund_and_original_quote(self):
        for state in ("pending", "failed", "paid"):
            event = {"request_id": str(uuid4()), "outcome": state}
            for repeat in range(2):
                response = self.api.post(self.url, event)
                self.assertEqual(response.status_code, 200, response.data)
                self.assertEqual(response.data["amount_toman"], 15000000)
        for repeat in range(2):
            self.assertEqual(
                self.api.post(
                    f"/api/v1/bookings/{self.booking.pk}/cancel/"
                ).status_code,
                200,
            )
        self.assertEqual(SimulatedPayment.objects.get().state, "refunded")
        self.assertEqual(SimulationEvent.objects.count(), 4)

    def test_foreign_booking_unavailable(self):
        self.api.force_authenticate(Guest.objects.create_user(username="other"))
        result = self.api.post(
            self.url, {"request_id": str(uuid4()), "outcome": "paid"}
        )
        self.assertEqual(result.status_code, 404)
        self.assertFalse(SimulationEvent.objects.exists())
