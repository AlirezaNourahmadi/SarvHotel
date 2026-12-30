from datetime import date
from django.test import TestCase
from rest_framework.test import APIClient
from accounts.models import Guest
from rooms.models import Room, Amenity


class RoomSearch(TestCase):
    def setUp(self):
        self.api = APIClient()
        self.api.force_authenticate(Guest.objects.create_user(username="traveler"))
        self.room = Room.objects.create(
            price_per_night=500, capacity=3, room_type="junior_suite"
        )
        self.other = Room.objects.create(
            price_per_night=900, capacity=4, room_type="family_suite"
        )
        self.a = Amenity.objects.create(name="Wi-Fi")
        self.b = Amenity.objects.create(name="Safe")
        self.room.amenities.add(self.a, self.b)
        self.other.amenities.add(self.a)

    def test_intersection(self):
        query = {
            "adults": 2,
            "children": 1,
            "price_min": 500,
            "price_max": 500,
            "room_type": ["junior_suite", "family_suite"],
            "amenities": [self.a.pk, self.b.pk],
        }
        self.assertEqual(
            [r["id"] for r in self.api.get("/api/v1/rooms/", query).data],
            [self.room.pk],
        )
        for key, value in [
            ("children", 2),
            ("price_min", 501),
            ("room_type", "family_suite"),
        ]:
            result = self.api.get("/api/v1/rooms/", {**query, key: value})
            if key == "price_min":
                self.assertEqual(result.status_code, 400)
            else:
                self.assertEqual(result.data, [])
        self.assertEqual(
            len(
                self.api.get(
                    "/api/v1/rooms/", {"amenities": [self.a.pk, self.b.pk]}
                ).data
            ),
            1,
        )

    def test_booking_capacity_and_price(self):
        data = {
            "room": self.room.pk,
            "adults": 2,
            "children": 2,
            "check_in": "2098-02-01",
            "check_out": "2098-02-03",
        }
        self.assertEqual(self.api.post("/api/v1/bookings/", data).status_code, 400)
        data["children"] = 1
        self.assertEqual(self.api.post("/api/v1/bookings/", data).status_code, 400)
        data["child_ages"] = [5]
        self.assertEqual(
            self.api.post(
                "/api/v1/bookings/", {**data, "expected_rate": 300}
            ).status_code,
            400,
        )
        response = self.api.post("/api/v1/bookings/", data)
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["quoted_total_toman"], 1000)
        self.assertEqual(response.data["children"], 1)
        data.update(check_in="2098-02-04", check_out="2098-02-06", child_ages=[6])
        self.assertEqual(self.api.post("/api/v1/bookings/", data, format="json").data["quoted_total_toman"], 1100)

    def test_gallery_uses_versioned_media_route(self):
        from django.urls import resolve
        from rooms.models import RoomImage
        photo = RoomImage.objects.create(room=self.room, image="room_images/example.jpg")
        response = self.api.get(f"/api/v1/rooms/{self.room.pk}/")
        url = response.data["images"][0]["image"]
        self.assertEqual(url,f"/api/v1/photos/{photo.pk}/")
        self.assertEqual(resolve(url).url_name,"room-photo")


class StockTests(TestCase):
    def test_inventory_permissions_and_validation(self):
        manager = Guest.objects.create_user(username="boss", is_manager=True)
        client = APIClient()
        room = Room.objects.create(room_type="lux_double")
        templates = "/api/v1/management/class-items/"
        stock = "/api/v1/management/stock/"
        client.force_authenticate(Guest.objects.create_user(username="visitor"))
        for url in (templates, stock):
            self.assertEqual(client.get(url).status_code, 403)
            self.assertEqual(client.post(url, {}).status_code, 403)
        client.force_authenticate(manager)
        data = dict(item="Towel", required=4, room_type="lux_double")
        self.assertEqual(client.post(templates, data).status_code, 201)
        self.assertEqual(client.post(templates, data).status_code, 400)
        data = dict(room=room.pk, item="Towel", usable=3, damaged=1)
        result = client.post(stock, data)
        self.assertEqual(result.status_code, 201)
        self.assertEqual(client.put(stock+str(result.data["id"])+"/", dict(data, usable=-1)).status_code, 400)
        self.assertEqual(client.get(stock).data[0]["usable"], 3)

    def test_only_management_sees_cleaning_state(self):
        from services.models import Service
        room = Room.objects.create(title="سرو", room_type="lux_double")
        service = Service.objects.create(room=room, service_type="cleaning")
        client = APIClient()
        self.assertNotIn("cleaning",client.get("/api/v1/rooms/").data[0])
        client.force_authenticate(Guest.objects.create_user(username="boss", is_manager=True))
        path = "/api/v1/management/rooms/"
        self.assertTrue(client.get(path).data[0]["cleaning"])
        service.done=True
        service.save()
        self.assertFalse(client.get(path).data[0]["cleaning"])

    def test_twin_recipe_and_independent_inspection(self):
        api=APIClient()
        api.force_authenticate(Guest.objects.create_user(username="inventory",is_manager=True))
        root="/api/v1/management/"
        self.assertGreaterEqual(len(api.get(root+"catalog/").data),10)
        recipe=api.get(root+"class-items/").data
        lamp=next(x for x in recipe if x["room_type"]=="twin" and x["item"]=="چراغ کنار تخت")
        self.assertTrue(lamp["specification"])
        self.assertEqual(api.put(root+"class-items/"+str(lamp["id"])+"/",dict(lamp,required=3)).status_code,200)
        self.assertEqual(api.get(root+"stock/").data,[])
