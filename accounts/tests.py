from django.test import TestCase
from django.urls import reverse
from .models import Guest


class ManagementAccessTests(TestCase):
    def setUp(self):
        self.user = Guest.objects.create_user(username="example")
        self.client.force_login(self.user)

    def test_guest_cannot_open_management_lists(self):
        for name in ("manager_booking_list", "manager_room_list", "manager_service_list",
                     "manager_staff_management", "staff_booking_list"):
            with self.subTest(name=name):
                self.assertEqual(self.client.get(reverse(name)).status_code, 302)

    def test_manager_can_open_booking_list(self):
        self.user.is_manager = True
        self.user.save()
        self.assertEqual(self.client.get(reverse("manager_booking_list")).status_code, 200)
