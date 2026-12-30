from django.test import TestCase

# Create your tests here.


class ServiceFlowTests(TestCase):
    def test_owner_or_manager_creates_and_only_assigned_staff_completes(self):
        from datetime import timedelta
        from django.utils import timezone
        from rest_framework.test import APIClient
        from accounts.models import Guest
        from bookings.models import Booking
        from rooms.models import Room

        owner = Guest.objects.create_user(username="owner")
        manager = Guest.objects.create_user(username="boss", is_manager=True)
        worker = Guest.objects.create_user(username="cleaner", is_staff=True)
        other = Guest.objects.create_user(username="other", is_staff=True)
        today = timezone.localdate()
        stay = Booking.objects.create(
            guest=owner,
            room=Room.objects.create(room_type="twin"),
            check_in=today,
            check_out=today + timedelta(days=2),
        )
        api = APIClient()
        url = "/api/v1/stay-services/"
        data = dict(booking=stay.pk, service_type="cleaning")
        api.force_authenticate(other)
        self.assertEqual(api.post(url, data).status_code, 404)
        api.force_authenticate(owner)
        self.assertEqual(api.post(url, data).status_code, 201)
        api.force_authenticate(manager)
        res = api.post(url, data)
        self.assertEqual(res.status_code, 201)
        path = url + str(res.data["id"]) + "/"
        self.assertEqual(
            api.post(path + "assign/", dict(assignee=worker.pk)).status_code, 200
        )
        api.force_authenticate(other)
        self.assertEqual(api.post(path + "complete/").status_code, 404)
        api.force_authenticate(worker)
        self.assertEqual(api.post(path + "complete/").status_code, 200)
        api.force_authenticate(owner)
        self.assertTrue(api.get(path).data["done"])
        stay.cancelled_at = timezone.now()
        stay.save()
        self.assertEqual(api.post(url, data).status_code, 400)
