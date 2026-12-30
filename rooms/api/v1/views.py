from drf_spectacular.utils import extend_schema, extend_schema_view
from django.http import FileResponse
from django.db.models import Exists, OuterRef
from services.models import Service
from django.shortcuts import get_object_or_404
from rest_framework import permissions, viewsets

from accounts.api.v1.permissions import ManagerOnly
from bookings.models import Booking
from rooms.models import Amenity, Room, RoomImage

from .serializers import (
    AmenitySerializer,
    ManagementRoomSerializer,
    AvailabilityQuery,
    RoomPhotoInput,
    RoomSerializer,
)





@extend_schema_view(list=extend_schema(parameters=[AvailabilityQuery]))
class RoomDirectory(viewsets.ReadOnlyModelViewSet):
    queryset = Room.objects.prefetch_related("amenities", "images").order_by("id")
    serializer_class = RoomSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        rows = super().get_queryset()
        if self.action != "list":
            return rows
        form = AvailabilityQuery(data=self.request.query_params)
        form.is_valid(raise_exception=True)
        filters = form.validated_data
        rows = rows.filter(is_available=True)
        if "adults" in filters or "children" in filters:
            rows = rows.filter(
                capacity__gte=filters.get("adults", 1) + filters.get("children", 0)
            )
        if "room_type" in filters:
            rows = rows.filter(room_type__in=filters["room_type"])
        if "price_min" in filters:
            rows = rows.filter(price_per_night__gte=filters["price_min"])
        if "price_max" in filters:
            rows = rows.filter(price_per_night__lte=filters["price_max"])
        for amenity in set(filters.get("amenities", [])):
            rows = rows.filter(amenities__pk=amenity)
        if "sort" in filters:
            order = {
                "price": "price_per_night",
                "-price": "-price_per_night",
                "capacity": "-capacity",
            }
            rows = rows.order_by(order[filters["sort"]], "pk")
        if "capacity" in filters:
            rows = rows.filter(capacity__gte=filters["capacity"])
        if "arrival" in filters:
            conflicts = Booking.objects.filter(
                cancelled_at__isnull=True,
                check_in__lt=filters["departure"],
                check_out__gt=filters["arrival"],
            )
            rows = rows.filter(is_available=True).exclude(
                pk__in=conflicts.values("room_id")
            )
        return rows


class RoomManagement(viewsets.ModelViewSet):
    queryset = Room.objects.prefetch_related("amenities", "images").annotate(
        occupied=Exists(Booking.objects.filter(room_id=OuterRef("pk"), arrived_at__isnull=False,
                                                departed_at__isnull=True, cancelled_at__isnull=True)),
        cleaning=Exists(Service.objects.filter(room_id=OuterRef("pk"), service_type="cleaning", done=False)),
    ).order_by("id")
    serializer_class = ManagementRoomSerializer
    permission_classes = [ManagerOnly]
    http_method_names = ["get", "post", "patch", "head", "options"]


class Amenities(viewsets.ModelViewSet):
    permission_classes = [ManagerOnly]
    serializer_class = AmenitySerializer
    queryset = Amenity.objects.order_by("name", "pk")


class RoomPhotos(viewsets.ModelViewSet):
    permission_classes = [ManagerOnly]
    serializer_class = RoomPhotoInput
    queryset = RoomImage.objects.order_by("room_id", "pk")


def public_photo(request, pk):
    photo = get_object_or_404(RoomImage, pk=pk)
    try:
        content = photo.image.open("rb")
    except FileNotFoundError:
        from django.http import Http404

        raise Http404
    return FileResponse(content)
