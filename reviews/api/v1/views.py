from rest_framework import mixins, serializers, viewsets

from bookings.models import Booking
from reviews.models import Review

from .serializers import ReviewSerializer


class StayReviews(mixins.CreateModelMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = ReviewSerializer

    def get_queryset(self):
        actor = self.request.user
        if not actor.is_authenticated:
            return Review.objects.none()
        return Review.objects.filter(guest=actor).order_by("-created_at")

    def perform_create(self, serializer):
        room = serializer.validated_data["room"]
        if not Booking.objects.filter(
            room=room,
            guest=self.request.user,
            departed_at__isnull=False,
            cancelled_at__isnull=True,
        ).exists():
            raise serializers.ValidationError("Reviews require a completed stay.")
        serializer.save(guest=self.request.user)
