from datetime import date
from uuid import uuid4

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import Guest
from bookings.models import Booking
from rooms.models import Room


class LedgerTests(TestCase):
    def setUp(self):
        self.api = APIClient()
        self.manager = Guest.objects.create_user(username="boss", is_manager=True)
        self.owner = Guest.objects.create_user(username="resident")
        self.other = Guest.objects.create_user(username="visitor")
        self.api.force_authenticate(self.manager)
        self.stay = Booking.objects.create(
            guest=self.owner,
            room=Room.objects.create(room_type="suite_city", price_per_night=20),
            check_in=date(2090, 1, 1),
            check_out=date(2090, 1, 3),
            arrived_at=timezone.now(),
        )

    def test_scope_and_idempotency(self):
        path = "/api/v1/charges/"
        body = dict(
            booking=self.stay.pk,
            request_id=str(uuid4()),
            amount_toman=50,
            description="Laundry",
        )
        item = self.api.post(path, body)
        self.assertEqual(item.status_code, 201, item.data)
        self.assertEqual(self.api.post(path, body).data["id"], item.data["id"])
        self.assertEqual(
            self.api.post(path, {**body, "amount_toman": 100}).status_code, 400
        )
        void = path + str(item.data["id"]) + "/void/"
        self.api.force_authenticate(self.other)
        self.assertEqual(self.api.get(path).data, [])
        self.assertEqual(self.api.post(path, body).status_code, 403)
        self.assertEqual(self.api.get("/api/v1/management/finance/").status_code, 403)
        self.api.force_authenticate(self.owner)
        self.assertEqual(len(self.api.get(path).data), 1)
        self.assertEqual(self.api.post(void).status_code, 403)
        self.api.force_authenticate(self.manager)
        self.assertEqual(self.api.post(void).status_code, 200)
        result = self.api.get("/api/v1/management/finance/").data
        self.assertEqual(
            result, [dict(category="charge", state="void", count=1, amount_toman=50)]
        )

    def test_manager_creates_isolated_supplier(self):
        path = "/api/v1/management/suppliers/"
        data = dict(
            company="Test",
            username="vendor",
            email="a@example.org",
            password=str(uuid4()),
        )
        response = self.api.post(path, data)
        self.assertEqual(response.status_code, 201, response.data)
        self.assertNotIn("password", response.data)
        self.assertEqual(self.api.post(path, data).status_code, 400)
        vendor = Guest.objects.get(username="vendor")
        self.assertTrue(vendor.check_password(data["password"]))
        self.api.force_authenticate(vendor)
        self.assertEqual(self.api.get(path).status_code, 403)
        self.assertEqual(self.api.post(path, data).status_code, 403)
