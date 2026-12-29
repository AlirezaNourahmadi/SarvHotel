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
        client=APIClient()
        guest=Guest.objects.create_user(username="visitor")
        worker=Guest.objects.create_user(username="worker",is_staff=True)
        desk=Guest.objects.create_user(username="desk",is_staff=True)
        desk.groups.add(Group.objects.create(name="receptionists"))
        manager=Guest.objects.create_user(username="manager",is_manager=True)
        room=Room.objects.create(room_type="suite_city",price_per_night=5000000)
        today=timezone.localdate(timezone=ZoneInfo("Asia/Tehran"))
        stay=reserve(guest,room.pk,today,today+timedelta(days=2))
        front=f"/api/v1/reception/{stay.pk}/"
        client.force_authenticate(guest)
        self.assertEqual(client.post(front+"arrive/").status_code,403)
        review={"room":room.pk,"rating":9,"comment":"Comfortable room"}
        self.assertEqual(client.post("/api/v1/reviews/",review).status_code,400)
        service=client.post("/api/v1/stay-services/",{"booking":stay.pk,"service_type":"cleaning"})
        self.assertEqual(service.status_code,201,service.data)
        url=f"/api/v1/stay-services/{service.data['id']}/"
        client.force_authenticate(manager)
        self.assertEqual(client.post(url+"assign/",{"assignee":worker.pk}).status_code,200)
        client.force_authenticate(worker)
        self.assertEqual(client.post(url+"complete/").status_code,200)
        client.force_authenticate(desk)
        self.assertEqual(client.post(front+"arrive/").status_code,200)
        self.assertEqual(client.post(front+"depart/").status_code,200)
        client.force_authenticate(guest)
        self.assertEqual(client.post("/api/v1/reviews/",review).status_code,201)
