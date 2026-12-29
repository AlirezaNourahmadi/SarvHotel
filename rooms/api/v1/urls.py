from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import Amenities, RoomDirectory, RoomManagement, RoomPhotos, public_photo

router = SimpleRouter()
router.register("rooms", RoomDirectory)
router.register("management/amenities", Amenities, basename="manage-amenity")
router.register("management/images", RoomPhotos, basename="manage-image")
router.register("management/rooms", RoomManagement, basename="manage-room")
urlpatterns = [
    path("photos/<int:pk>/", public_photo, name="room-photo"),
]
