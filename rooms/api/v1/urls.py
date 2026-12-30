from django.urls import path
from rest_framework.routers import SimpleRouter

from .inventory import Items, Stock, Catalog
from .views import Amenities, RoomDirectory, RoomManagement, RoomPhotos, public_photo

router = SimpleRouter()
router.register("management/catalog",Catalog,basename="item-catalog")
router.register("management/class-items", Items, basename="class-items")
router.register("management/stock", Stock, basename="room-stock")
router.register("rooms", RoomDirectory)
router.register("management/amenities", Amenities, basename="manage-amenity")
router.register("management/images", RoomPhotos, basename="manage-image")
router.register("management/rooms", RoomManagement, basename="manage-room")
urlpatterns = [
    path("photos/<int:pk>/", public_photo, name="room-photo"),
]
