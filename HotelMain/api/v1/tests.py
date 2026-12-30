from datetime import timedelta
from zoneinfo import ZoneInfo

from django.contrib.auth.models import Group
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import Guest
from bookings.operations import reserve
from rooms.models import Room


class StayJourney(TestCase):
    def test_arrival_service_departure_and_review(self):
        client = APIClient()
        guest = Guest.objects.create_user(username="visitor")
        worker = Guest.objects.create_user(username="worker", is_staff=True)
        desk = Guest.objects.create_user(username="desk", is_staff=True)
        desk.groups.add(Group.objects.create(name="receptionists"))
        manager = Guest.objects.create_user(username="manager", is_manager=True)
        room = Room.objects.create(room_type="suite_city", price_per_night=5000000)
        today = timezone.localdate(timezone=ZoneInfo("Asia/Tehran"))
        stay = reserve(guest, room.pk, today, today + timedelta(days=2))
        front = f"/api/v1/reception/{stay.pk}/"
        client.force_authenticate(guest)
        self.assertEqual(client.post(front + "arrive/").status_code, 403)
        review = {"room": room.pk, "rating": 9, "comment": "Comfortable room"}
        self.assertEqual(client.post("/api/v1/reviews/", review).status_code, 400)
        service = client.post(
            "/api/v1/stay-services/", {"booking": stay.pk, "service_type": "cleaning"}
        )
        self.assertEqual(service.status_code, 201, service.data)
        url = f"/api/v1/stay-services/{service.data['id']}/"
        client.force_authenticate(manager)
        self.assertEqual(
            client.post(url + "assign/", {"assignee": worker.pk}).status_code, 200
        )
        client.force_authenticate(worker)
        self.assertEqual(client.post(url + "complete/").status_code, 200)
        client.force_authenticate(desk)
        self.assertEqual(client.post(front + "arrive/").status_code, 200)
        self.assertEqual(client.post(front + "depart/").status_code, 200)
        client.force_authenticate(guest)
        self.assertEqual(client.post("/api/v1/reviews/", review).status_code, 201)

    def test_metrics_allocate_partial_stays(self):
        from Home.api.v1.metrics import room_metrics

        guest = Guest.objects.create_user(username="sample")
        today = timezone.localdate(timezone=ZoneInfo("Asia/Tehran"))
        self.assertIsNone(room_metrics(today, 1)["occupancy_percent"])
        room = Room.objects.create(room_type="suite_city", price_per_night=1400000)
        Room.objects.create(room_type="suite_city", price_per_night=1200000)
        reserve(guest, room.pk, today, today + timedelta(days=3))
        metrics = room_metrics(today, 2)
        self.assertEqual(metrics["sold_nights"], 2)
        self.assertEqual(metrics["booked_adr_toman"], 1400000)
        self.assertEqual(metrics["booked_revpar_toman"], 700000)
        self.assertEqual(metrics["occupancy_percent"], 50)

    def test_manager_role_change_is_immediate_and_logged(self):
        from accounts.models import RoleChange

        manager = Guest.objects.create_user(username="admin-test", is_manager=True)
        worker = Guest.objects.create_user(username="worker-test", is_staff=True)
        client = APIClient()
        client.force_authenticate(manager)
        url = f"/api/v1/management/accounts/{worker.pk}/role/"
        self.assertEqual(client.post(url, {"role": "receptionist"}).status_code, 200)
        client.force_authenticate(worker)
        self.assertEqual(client.get("/api/v1/reception/").status_code, 200)
        client.force_authenticate(manager)
        self.assertEqual(client.post(url, {"role": "guest"}).status_code, 200)
        worker.refresh_from_db()
        client.force_authenticate(worker)
        self.assertEqual(client.get("/api/v1/reception/").status_code, 403)
        self.assertEqual(RoleChange.objects.filter(account=worker).count(), 2)

    def test_guest_cannot_manage_rooms(self):
        client = APIClient()
        guest = Guest.objects.create_user(username="ordinary-user")
        client.force_authenticate(guest)
        self.assertEqual(
            client.post(
                "/api/v1/management/rooms/", {"room_type": "suite_city"}
            ).status_code,
            403,
        )

    def test_role_boundaries_and_image_upload(self):
        import tempfile
        from io import BytesIO

        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        from PIL import Image

        manager = Guest.objects.create_user(username="photo-manager", is_manager=True)
        room = Room.objects.create(room_type="suite_city")
        client = APIClient()
        client.force_authenticate(manager)
        url = "/api/v1/management/images/"
        with tempfile.TemporaryDirectory() as path, override_settings(MEDIA_ROOT=path):
            bad = SimpleUploadedFile(
                "bad.jpg", b"unreadable", content_type="image/jpeg"
            )
            self.assertEqual(
                client.post(url, {"room": room.pk, "image": bad}).status_code, 400
            )
            other = BytesIO()
            Image.new("RGB", (4, 4), "white").save(other, "TIFF")
            wrong_format = SimpleUploadedFile(
                "other.png", other.getvalue(), content_type="image/png"
            )
            self.assertEqual(
                client.post(url, {"room": room.pk, "image": wrong_format}).status_code, 400
            )
            buff = BytesIO()
            Image.new("RGB", (5, 5), "white").save(buff, "PNG")
            upload = SimpleUploadedFile(
                "test.png", buff.getvalue(), content_type="image/png"
            )
            saved = client.post(url, {"room": room.pk, "image": upload})
            self.assertEqual(saved.status_code, 201, saved.data)
            client.force_authenticate(None)
            response = client.get(f"/api/v1/photos/{saved.data['id']}/")
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response["Content-Type"], "image/jpeg")
            response.close()

    def test_dashboard_records_restricted_and_period_scoped(self):
        manager = Guest.objects.create_user(username="hotel-manager", is_manager=True)
        guest = Guest.objects.create_user(username="only-guest")
        room = Room.objects.create(room_type="suite_city", price_per_night=4500000)
        today = timezone.localdate(timezone=ZoneInfo("Asia/Tehran"))
        booking = reserve(guest, room.pk, today, today + timedelta(days=2))
        api = APIClient()
        api.force_authenticate(guest)
        root = "/api/v1/management/dashboard/records/"
        self.assertEqual(api.get(root, {"metric": "arrivals"}).status_code, 403)
        api.force_authenticate(manager)
        self.assertEqual(
            api.get(root, {"metric": "arrivals"}).data[0]["id"], booking.pk
        )
        self.assertEqual(api.get(root, {"metric": "departures"}).data, [])
        self.assertEqual(
            len(api.get(root, {"metric": "departures", "days": "7"}).data), 1
        )
        self.assertEqual(
            api.get(root, {"metric": "departures", "days": "invalid"}).status_code, 400
        )


class VersionedRoutingTests(TestCase):
    def test_routes_belong_to_their_application_and_keep_the_public_prefix(self):
        from django.urls import resolve, reverse

        from HotelMain.api.v1.urls import apps

        expected = {
            "accounts": ("register/", "me/", "management/accounts/"),
            "bookings": ("bookings/", "reception/"),
            "Home": ("management/dashboard/", "management/dashboard/records/"),
            "payments": ("bookings/1/simulated-payment/",),
            "procurement": ("purchase-orders/",),
            "reviews": ("reviews/",),
            "rooms": ("rooms/", "management/images/", "photos/1/"),
            "services": ("stay-services/",),
            "staff": ("tasks/", "notices/", "task-roster/"),
        }
        self.assertEqual(
            {module.__name__ for module in apps},
            {f"{app}.api.v1.urls" for app in expected},
        )
        for app, paths in expected.items():
            for route in paths:
                with self.subTest(route=route):
                    match = resolve("/api/v1/" + route)
                    view = getattr(match.func, "cls", match.func)
                    self.assertEqual(view.__module__, f"{app}.api.v1.views")
        self.assertEqual(reverse("booking-list"), "/api/v1/bookings/")
        self.assertEqual(reverse("room-detail", args=[42]), "/api/v1/rooms/42/")
        self.assertEqual(reverse("schema"), "/api/v1/schema/")
