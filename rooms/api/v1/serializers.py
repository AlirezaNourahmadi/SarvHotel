from io import BytesIO
from uuid import uuid4

from django.core.files.base import ContentFile
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework import serializers

from rooms.models import Amenity, Room, RoomImage


class RoomImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = RoomImage
        fields = ("id", "image", "caption")


class AmenitySerializer(serializers.ModelSerializer):
    class Meta:
        model = Amenity
        fields = "__all__"


class RoomSerializer(serializers.ModelSerializer):
    images = RoomImageSerializer(many=True, read_only=True)
    amenities = AmenitySerializer(many=True, read_only=True)
    amenity_ids = serializers.PrimaryKeyRelatedField(
        source="amenities",
        queryset=Amenity.objects.all(),
        many=True,
        write_only=True,
        required=False,
    )

    class Meta:
        model = Room
        fields = (
            "id",
            "title",
            "room_type",
            "bed_type",
            "size",
            "capacity",
            "view",
            "description",
            "price_per_night",
            "demo_photo",
            "features",
            "is_available",
            "amenities",
            "amenity_ids",
            "images",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("demo_photo", "created_at", "updated_at")


class RoomPhotoInput(serializers.ModelSerializer):
    class Meta:
        model = RoomImage
        fields = ["id", "room", "image", "caption"]

    def validate_image(self, upload):
        if upload.size > 5 * 1024 * 1024:
            raise serializers.ValidationError("Maximum image size is 5 MiB.")
        try:
            upload.seek(0)
            with Image.open(upload) as image:
                if (
                    image.format not in ("JPEG", "PNG", "WEBP")
                    or image.width * image.height > 12000000
                ):
                    raise serializers.ValidationError(
                        "Choose a JPEG, PNG or WebP of at most 12 megapixels."
                    )
                image = ImageOps.exif_transpose(image).convert("RGB")
                image.thumbnail((1800, 1200))
                buf = BytesIO()
                image.save(buf, "JPEG", quality=86)
                return ContentFile(buf.getvalue(), name=f"{uuid4()}.jpg")
        except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
            raise serializers.ValidationError("Unreadable image.") from exc


class AvailabilityQuery(serializers.Serializer):
    arrival = serializers.DateField(required=False)
    departure = serializers.DateField(required=False)
    capacity = serializers.IntegerField(min_value=1, required=False)

    def validate(self, attrs):
        start, end = attrs.get("arrival"), attrs.get("departure")
        if bool(start) != bool(end) or (start and start >= end):
            raise serializers.ValidationError(
                "Supply both dates with departure after arrival."
            )
        return attrs
