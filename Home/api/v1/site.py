import io
from uuid import uuid4

from django.core.files.base import ContentFile
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from PIL import Image, ImageOps
from rest_framework import permissions, serializers, generics
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser

from Home.models import Appearance, SitePhoto


class SiteEditor(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.is_superuser


class Theme(serializers.Serializer):
    primary = serializers.RegexField(r"^#[0-9a-fA-F]{6}$")
    paper = serializers.RegexField(r"^#[0-9a-fA-F]{6}$")
    ink = serializers.RegexField(r"^#[0-9a-fA-F]{6}$")
    radius = serializers.IntegerField(min_value=0, max_value=36)
    show_about = serializers.BooleanField()
    photos = serializers.DictField(child=serializers.PrimaryKeyRelatedField(queryset=SitePhoto.objects.all()))
    labels = serializers.DictField(child=serializers.CharField(max_length=600))

    def validate_photos(self, values):
        if set(values) - {"hero", "login", "about", "logo", "checkout"}:
            raise serializers.ValidationError("Unknown placement")
        return {key: obj.pk for key, obj in values.items()}

    def validate_labels(self, values):
        if len(values) > 500 or any(len(k) > 650 for k in values):
            raise serializers.ValidationError("Label limit exceeded")
        return values


class SiteSettings(generics.GenericAPIView):
    serializer_class = Theme
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request):
        current = Appearance.objects.last()
        return Response(current.content if current else {
            "primary": "#09574d", "paper": "#f8f7f1", "ink": "#113132", "radius": 14,
            "labels": {}, "photos": {}, "show_about": True,
        })


class Publish(generics.GenericAPIView):
    serializer_class = Theme
    permission_classes = [SiteEditor]

    def post(self, request):
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        record = Appearance.objects.create(content=data.validated_data, author=request.user)
        return Response(record.content)


class PhotoInput(serializers.ModelSerializer):
    class Meta:
        model = SitePhoto
        fields = ("id", "image")
        extra_kwargs = {"image": {"write_only": True}}

    def validate_image(self, value):
        if value.size > 5 * 1024 * 1024:
            raise serializers.ValidationError("Maximum size 5 MB")
        value.seek(0)
        with Image.open(value) as img:
            if img.format not in ("JPEG", "PNG", "WEBP") or img.width * img.height > 16000000:
                raise serializers.ValidationError("Use JPEG, PNG or WebP up to 16 megapixels")
            output = io.BytesIO()
            clean = ImageOps.exif_transpose(img).convert("RGBA")
            clean.thumbnail((2400, 2400))
            clean.save(output, "WEBP", quality=88)
            return ContentFile(output.getvalue(), name=f"{uuid4()}.webp")


class Upload(generics.CreateAPIView):
    permission_classes = [SiteEditor]
    parser_classes = [MultiPartParser]
    serializer_class = PhotoInput


def site_photo(request, pk):
    photo = get_object_or_404(SitePhoto, pk=pk)
    try:
        return FileResponse(photo.image.open("rb"), content_type="image/webp")
    except FileNotFoundError:
        raise Http404
