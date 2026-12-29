from io import BytesIO
from uuid import uuid4

from django.core.files.base import ContentFile
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework import serializers

from .models import RoomImage


def public_photo(request, pk):
    photo = get_object_or_404(RoomImage, pk=pk)
    try:
        content = photo.image.open("rb")
    except FileNotFoundError:
        from django.http import Http404

        raise Http404
    return FileResponse(content)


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
