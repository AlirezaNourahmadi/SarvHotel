from rest_framework import serializers, viewsets
from accounts.api.v1.permissions import ManagerOnly, Delegated, allowed
from rooms.models import ClassItem, RoomStock, CatalogItem


class ItemSerializer(serializers.ModelSerializer):
    required = serializers.IntegerField(min_value=1, max_value=32767)

    class Meta:
        model = ClassItem
        fields = (
            "id",
            "item",
            "required",
            "room_type",
            "category",
            "unit",
            "specification",
        )


class StockSerializer(serializers.ModelSerializer):
    class Meta:
        model = RoomStock
        fields = (
            "id",
            "item",
            "room",
            "usable",
            "damaged",
            "specification",
            "note",
            "inspected_at",
        )


class Items(viewsets.ModelViewSet):
    resource = "class-items"
    permission_classes = [Delegated]
    serializer_class = ItemSerializer
    queryset = ClassItem.objects.order_by("item")
    http_method_names = ["get", "post", "put", "delete", "head", "options"]
    pagination_class = None


class Stock(viewsets.ModelViewSet):
    resource = "stock"
    permission_classes = [Delegated]
    serializer_class = StockSerializer
    queryset = RoomStock.objects.order_by("item")
    http_method_names = ["get", "post", "put", "delete", "head", "options"]
    pagination_class = None


class CatalogSerializer(serializers.ModelSerializer):
    class Meta:
        model = CatalogItem
        fields = ("id", "item", "category", "unit", "specification")


class Catalog(viewsets.ModelViewSet):
    resource = "class-items"
    permission_classes = [Delegated]
    serializer_class = CatalogSerializer
    queryset = CatalogItem.objects.order_by("category", "item")
    pagination_class = None
