from django.test import TestCase
from django.urls import reverse
from .models import Guest


class ManagementAccessTests(TestCase):
    def setUp(self):
        self.user = Guest.objects.create_user(username="example")
        self.client.force_login(self.user)

    def test_guest_cannot_open_management_lists(self):
        for name in (
            "manager_booking_list",
            "manager_room_list",
            "manager_service_list",
            "manager_staff_management",
            "staff_booking_list",
        ):
            with self.subTest(name=name):
                self.assertEqual(self.client.get(reverse(name)).status_code, 302)

    def test_manager_can_open_booking_list(self):
        self.user.is_manager = True
        self.user.save()
        self.assertEqual(
            self.client.get(reverse("manager_booking_list")).status_code, 200
        )


class TokenTests(TestCase):
    def test_rotation_revocation_and_expiry(self):
        from datetime import timedelta
        from rest_framework.test import APIClient
        from rest_framework_simplejwt.tokens import AccessToken

        user = Guest.objects.create_user(
            username="sample", password="test-only-credential"
        )
        api = APIClient()
        pair = api.post(
            "/api/v1/token/", {"username": "sample", "password": "test-only-credential"}
        ).data
        rotated = api.post("/api/v1/token/refresh/", {"refresh": pair["refresh"]})
        self.assertEqual(rotated.status_code, 200)
        self.assertEqual(
            api.post(
                "/api/v1/token/refresh/", {"refresh": pair["refresh"]}
            ).status_code,
            401,
        )
        self.assertEqual(
            api.post(
                "/api/v1/token/logout/", {"refresh": rotated.data["refresh"]}
            ).status_code,
            200,
        )
        self.assertEqual(
            api.post(
                "/api/v1/token/refresh/", {"refresh": rotated.data["refresh"]}
            ).status_code,
            401,
        )
        expired = AccessToken.for_user(user)
        expired.set_exp(lifetime=timedelta(minutes=-2))
        api.credentials(HTTP_AUTHORIZATION="Bearer " + str(expired))
        self.assertEqual(api.get("/api/v1/me/").status_code, 401)

    def test_password_reset_link_is_single_use(self):
        from django.core import mail
        from urllib.parse import urlparse, parse_qs
        from rest_framework.test import APIClient

        guest = Guest.objects.create_user(
            username="reset-guest",
            email="example@example.invalid",
            password="test-only-secret",
        )
        api = APIClient()
        self.assertEqual(
            api.post(
                "/api/v1/password/reset/", {"email": "unknown@example.invalid"}
            ).status_code,
            202,
        )
        self.assertEqual(
            api.post("/api/v1/password/reset/", {"email": guest.email}).status_code, 202
        )
        token = {
            k: v[0] for k, v in parse_qs(urlparse(mail.outbox[-1].body).query).items()
        }
        token["password"] = "Changed-placeholder-d38q!"
        self.assertEqual(api.post("/api/v1/password/confirm/", token).status_code, 204)
        self.assertEqual(api.post("/api/v1/password/confirm/", token).status_code, 400)


class LegacyAccessTests(TestCase):
    def test_ordinary_staff_dashboard_omits_guest_records(self):
        from datetime import date,timedelta
        from rooms.models import Room
        from bookings.models import Booking
        worker=Guest.objects.create_user(username="housekeeper",is_staff=True)
        guest=Guest.objects.create_user(username="guest-private")
        room=Room.objects.create(room_type="suite_city")
        Booking.objects.create(guest=guest,room=room,check_in=date.today(),check_out=date.today()+timedelta(days=2))
        self.client.force_login(worker)
        response=self.client.get("/staff/dashboard/")
        self.assertEqual(response.status_code,200)
        self.assertEqual(len(response.context["bookings"]),0)
