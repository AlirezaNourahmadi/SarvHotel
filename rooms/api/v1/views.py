from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import permissions, viewsets

from accounts.api.v1.permissions import ManagerOnly
from bookings.models import Booking
from rooms.models import Amenity, Room, RoomImage

from .serializers import (
    AmenitySerializer,
    AvailabilityQuery,
    RoomPhotoInput,
    RoomSerializer,
)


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
    queryset = Room.objects.prefetch_related("amenities", "images").order_by("id")
    serializer_class = RoomSerializer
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
