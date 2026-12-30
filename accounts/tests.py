from django.test import TestCase
from django.urls import reverse
from .models import Guest


class InterfaceTests(TestCase):
    def test_removed_pages_are_not_routable(self):
        for path in (
            "/",
            "/rooms/",
            "/staff/dashboard/",
            "/accounts/login/",
            "/accounts/manager/dashboard/",
            "/bookings/",
            "/payments/",
            "/services/",
        ):
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 404)
                self.assertEqual(self.client.post(path).status_code, 404)

    def test_technical_admin_and_api_remain(self):
        self.assertEqual(self.client.get(reverse("admin:login")).status_code, 200)
        self.assertEqual(self.client.get(reverse("room-list")).status_code, 200)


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


class StaffAccessTests(TestCase):
    def test_ordinary_staff_cannot_view_reception(self):
        from rest_framework.test import APIClient

        client = APIClient()
        client.force_authenticate(
            Guest.objects.create_user(username="housekeeper", is_staff=True)
        )
        self.assertEqual(client.get("/api/v1/reception/").status_code, 403)


class PersonalProfileTests(TestCase):
    def test_self_only(self):
        from rest_framework.test import APIClient

        client = APIClient()
        url = "/api/v1/me/profile/"
        self.assertIn(client.get(url).status_code, [401, 403])
        actor = Guest.objects.create_user(username="traveller")
        other = Guest.objects.create_user(username="another")
        client.force_authenticate(actor)
        self.assertEqual(client.patch(url, {"phone_number": "abc"}).status_code, 400)
        result = client.patch(
            url, {"id": other.pk, "is_manager": True, "first_name": "Ali"}
        )
        self.assertEqual(result.status_code, 200)
        actor.refresh_from_db()
        other.refresh_from_db()
        self.assertFalse(actor.is_manager)
        self.assertEqual(actor.first_name, "Ali")
        self.assertEqual(other.first_name, "")


class PortalTests(TestCase):
    def test_server_rejects_mismatched_portals_before_issuing_tokens(self):
        from rest_framework_simplejwt.token_blacklist.models import OutstandingToken
        from accounts.models import Guest
        from procurement.models import Supplier
        from rest_framework.test import APIClient

        client = APIClient()
        for portal in ["manager", "supplier", "guest", "staff", "site"]:
            user = Guest.objects.create_user(
                username="test-" + portal,
                password="example-only-pass",
                is_staff=portal in ("staff", "site"),
                is_superuser=portal == "site",
                is_manager=portal == "manager",
            )
            if portal == "supplier":
                Supplier.objects.create(account=user, company="test")
            data = dict(username=user.username, password="example-only-pass")
            wrong = "manager" if portal == "guest" else "guest"
            response = client.post("/api/v1/token/", dict(data, portal=wrong))
            self.assertEqual(response.status_code, 401)
            self.assertFalse(OutstandingToken.objects.filter(user=user).exists())
            response = client.post("/api/v1/token/", dict(data, portal=portal))
            self.assertEqual(response.status_code, 200)
            client.credentials(HTTP_AUTHORIZATION="Bearer " + response.data["access"])
            self.assertEqual(
                client.get("/api/v1/management/roles/").status_code,
                200 if portal == "manager" else 403,
            )
            if portal != "site":
                self.assertEqual(client.get("/api/v1/site/draft/").status_code, 403)
            client.credentials()
