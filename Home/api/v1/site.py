import io
from uuid import uuid4

from django.core.files.base import ContentFile
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from PIL import Image, ImageOps
from rest_framework import permissions, serializers, generics
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser

from Home.models import Appearance, SitePhoto, SiteDraft
from drf_spectacular.utils import extend_schema
from django.db import transaction


class SiteEditor(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.is_superuser


class ContentBlock(serializers.Serializer):
    title = serializers.CharField(max_length=100)
    title_en = serializers.CharField(max_length=100, allow_blank=True)
    text = serializers.CharField(max_length=2400, allow_blank=True)
    text_en = serializers.CharField(max_length=2400, allow_blank=True)
    image = serializers.IntegerField(min_value=1, allow_null=True)
    visible = serializers.BooleanField()
    placement = serializers.ChoiceField(choices=["before", "after", "page"])
    slug = serializers.RegexField(r"^[a-z0-9][a-z0-9-]{0,59}$")
    button = serializers.CharField(max_length=60, allow_blank=True)
    button_en = serializers.CharField(max_length=60, allow_blank=True)
    link = serializers.RegexField(r"^/[a-zA-Z0-9#_-][a-zA-Z0-9#_/-]*$|^/$", allow_blank=True)

    def validate_image(self, value):
        if value and not SitePhoto.objects.filter(pk=value).exists():
            raise serializers.ValidationError("Unknown image")
        return value


class Theme(serializers.Serializer):
    blocks = ContentBlock(many=True, required=False, max_length=30)
    font_size = serializers.IntegerField(min_value=14, max_value=20, required=False)
    accent = serializers.RegexField(r"^#[0-9a-fA-F]{6}$", required=False)
    contact = serializers.CharField(max_length=200, required=False, allow_blank=True)
    about_first = serializers.BooleanField(required=False)

    def validate_blocks(self, blocks):
        if len({b["slug"] for b in blocks}) != len(blocks):
            raise serializers.ValidationError("Duplicate slug")
        return blocks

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
        if current:
            content = current.content.copy()
            if "blocks" in content:
                content["blocks"] = [b for b in content["blocks"] if b["visible"]]
            return Response(content)
        return Response({
            "primary": "#09574d", "paper": "#f8f7f1", "ink": "#113132", "radius": 14,
            "labels": {}, "photos": {}, "show_about": True,
        })


class Publish(generics.GenericAPIView):
    serializer_class = Theme
    permission_classes = [SiteEditor]

    def post(self, request):
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        with transaction.atomic():
            record = Appearance.objects.create(content=data.validated_data, author=request.user)
            SiteDraft.objects.filter(author=request.user).delete()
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


class Revision(serializers.ModelSerializer):
    class Meta:
        model = Appearance
        fields = ("id", "published_at", "content")


class Versions(generics.ListAPIView):
    permission_classes = [SiteEditor]
    serializer_class = Revision
    pagination_class = None
    queryset = Appearance.objects.order_by("-pk")


class Draft(generics.GenericAPIView):
    permission_classes = [SiteEditor]
    serializer_class = Theme

    def get(self, request):
        row = SiteDraft.objects.filter(author=request.user).first()
        if not row:
            return Response(status=204)
        return Response(row.content)

    def put(self, request):
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        row, _ = SiteDraft.objects.update_or_create(
            author=request.user, defaults={"content": data.validated_data}
        )
        return Response(row.content)

    @extend_schema(responses={204: None})
    def delete(self, request):
        SiteDraft.objects.filter(author=request.user).delete()
        return Response(status=204)
