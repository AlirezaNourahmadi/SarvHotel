from io import BytesIO
from uuid import uuid4

from django.core.files.base import ContentFile
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework import serializers

from rooms.models import Amenity, Room, RoomImage


class RoomImageSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()

    def get_image(self, obj) -> str:
        from django.urls import reverse
        return reverse("room-photo",kwargs={"pk":obj.pk})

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
            "title", "title_en", "description_en", "bed_type_en", "view_en",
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
    image = serializers.FileField()

    class Meta:
        model = RoomImage
        fields = ["id", "room", "image", "caption"]

    def validate_image(self, upload):
        if upload.size > 5 * 1024 * 1024:
            raise serializers.ValidationError("Maximum image size is 5 MiB.")
        try:
            upload.seek(0)
            with Image.open(upload, formats=["JPEG", "PNG", "WEBP"]) as image:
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
    adults = serializers.IntegerField(min_value=1, max_value=20, required=False)
    children = serializers.IntegerField(min_value=0, max_value=20, required=False)
    price_min = serializers.IntegerField(min_value=0, required=False)
    price_max = serializers.IntegerField(min_value=0, required=False)
    room_type = serializers.ListField(
        child=serializers.ChoiceField(choices=Room.ROOM_TYPES),
        required=False,
        max_length=10,
    )
    amenities = serializers.ListField(
        child=serializers.IntegerField(min_value=1), required=False, max_length=32
    )
    sort = serializers.ChoiceField(
        choices=["price", "-price", "capacity"], required=False
    )

    arrival = serializers.DateField(required=False)
    departure = serializers.DateField(required=False)
    capacity = serializers.IntegerField(min_value=1, required=False)

    def validate(self, attrs):
        if attrs.get("price_min", 0) > attrs.get("price_max", float("inf")):
            raise serializers.ValidationError("حداقل قیمت باید کمتر از حداکثر باشد.")
        start, end = attrs.get("arrival"), attrs.get("departure")
        if bool(start) != bool(end) or (start and start >= end):
            raise serializers.ValidationError(
                "Supply both dates with departure after arrival."
            )
        return attrs


class ManagementRoomSerializer(RoomSerializer):
    occupied = serializers.BooleanField(read_only=True)
    cleaning = serializers.BooleanField(read_only=True)

    class Meta(RoomSerializer.Meta):
        fields = RoomSerializer.Meta.fields + ("occupied", "cleaning")
