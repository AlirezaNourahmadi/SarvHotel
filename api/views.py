from rest_framework import generics, permissions, viewsets

from rooms.models import Room
from .serializers import RegisterSerializer, RoomSerializer


class RoomDirectory(viewsets.ReadOnlyModelViewSet):
    queryset = Room.objects.prefetch_related("amenities", "images").order_by("id")
    serializer_class = RoomSerializer
    permission_classes = [permissions.AllowAny]


class Registration(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]
