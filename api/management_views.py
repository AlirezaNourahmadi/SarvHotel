from datetime import timedelta
from zoneinfo import ZoneInfo
from django.utils import timezone
from rest_framework import permissions, serializers, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from drf_spectacular.utils import extend_schema, inline_serializer
from accounts.models import Guest, RoleChange
from bookings.models import Booking
from rooms.models import Room
from procurement.models import Supplier
from staff.models import WorkTask, TaskEvent
from .serializers import RoomSerializer


class ManagerOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.is_manager


class RoomManagement(viewsets.ModelViewSet):
    queryset = Room.objects.prefetch_related("amenities", "images").order_by("id")
    serializer_class = RoomSerializer
    permission_classes = [ManagerOnly]
    http_method_names = ["get", "post", "patch", "head", "options"]


from .metrics import room_metrics, staff_activity


class DashboardData(serializers.Serializer):
    staff_activity = serializers.ListField()
    room_metrics = serializers.DictField()
    period_days = serializers.IntegerField()
    arrivals = serializers.IntegerField()
    departures = serializers.IntegerField()
    overdue = serializers.IntegerField()
    approvals = serializers.IntegerField()
    staff = serializers.ListField()
    suppliers = serializers.ListField()


@extend_schema(responses=DashboardData)
@api_view(["GET"])
@permission_classes([ManagerOnly])
def dashboard(request):
    period = request.query_params.get("days", "1")
    if period not in ("1", "7", "30"):
        raise serializers.ValidationError({"days": "Choose 1, 7 or 30."})
    now = timezone.now()
    today = timezone.localdate(now, ZoneInfo("Asia/Tehran"))
    end = today + timedelta(days=int(period))
    stays = Booking.objects.filter(cancelled_at__isnull=True)
    return Response(
        {
            "staff_activity": staff_activity(now - timedelta(days=int(period)), now),
            "room_metrics": room_metrics(today, int(period)),
            "period_days": int(period),
            "arrivals": stays.filter(check_in__gte=today, check_in__lt=end).count(),
            "departures": stays.filter(check_out__gte=today, check_out__lt=end).count(),
            "overdue": WorkTask.objects.filter(due_at__lt=now)
            .exclude(state="approved")
            .count(),
            "approvals": TaskEvent.objects.filter(
                action="approve", created_at__gte=now - timedelta(days=int(period))
            ).count(),
            "staff": list(
                Guest.objects.filter(is_active=True, is_staff=True).values(
                    "id", "username"
                )
            ),
            "suppliers": list(Supplier.objects.values("id", "company")),
        }
    )


@extend_schema(
    responses=inline_serializer(
        name="CurrentAccount",
        fields={
            "id": serializers.IntegerField(),
            "is_supervisor": serializers.BooleanField(),
            "username": serializers.CharField(),
            "is_manager": serializers.BooleanField(),
            "is_staff": serializers.BooleanField(),
            "is_reception": serializers.BooleanField(),
            "is_supplier": serializers.BooleanField(),
        },
    )
)
@api_view(["GET"])
def current_account(request):
    u = request.user
    return Response(
        {
            "id": u.pk,
            "is_supervisor": u.is_staff
            and u.groups.filter(name="supervisors").exists(),
            "username": u.username,
            "is_manager": u.is_manager,
            "is_staff": u.is_staff,
            "is_reception": u.is_staff
            and u.groups.filter(name="receptionists").exists(),
            "is_supplier": Supplier.objects.filter(account=u).exists(),
        }
    )


class AccountSummary(serializers.ModelSerializer):
    class Meta:
        model = Guest
        fields = ["id", "username", "first_name", "last_name", "is_staff", "is_manager"]


class RoleChoice(serializers.Serializer):
    role = serializers.ChoiceField(
        choices=[
            "guest",
            "receptionist",
            "cleaner",
            "service_provider",
            "supervisor",
            "manager",
        ]
    )


from django.contrib.auth.models import Group
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework.decorators import action


class AccountManagement(viewsets.ReadOnlyModelViewSet):
    queryset = Guest.objects.order_by("username")
    serializer_class = AccountSummary
    permission_classes = [ManagerOnly]

    @extend_schema(request=RoleChoice, responses=AccountSummary)
    @action(detail=True, methods=["post"])
    @transaction.atomic
    def role(self, request, pk=None):
        account = get_object_or_404(Guest.objects.select_for_update(), pk=pk)
        if account.pk == request.user.pk or account.is_superuser:
            raise serializers.ValidationError("Select another non-superuser account.")
        form = RoleChoice(data=request.data)
        form.is_valid(raise_exception=True)
        role = form.validated_data["role"]
        if (
            role == "guest"
            and WorkTask.objects.filter(assignee=account)
            .exclude(state="approved")
            .exists()
        ):
            raise serializers.ValidationError(
                "Reassign open work before removing staff access."
            )
        if (
            role not in ("manager", "supervisor")
            and WorkTask.objects.filter(reviewer=account)
            .exclude(state="approved")
            .exists()
        ):
            raise serializers.ValidationError(
                "Reassign open review responsibilities first."
            )
        groups = {
            "receptionist": "receptionists",
            "supervisor": "supervisors",
            "cleaner": "cleaners",
            "service_provider": "service providers",
        }
        previous = (
            "manager"
            if account.is_manager
            else ",".join(
                account.groups.filter(name__in=groups.values()).values_list(
                    "name", flat=True
                )
            )
            or ("staff" if account.is_staff else "guest")
        )
        RoleChange.objects.create(
            actor=request.user, account=account, previous=previous, role=role
        )
        account.groups.remove(*Group.objects.filter(name__in=groups.values()))
        if role in groups:
            account.groups.add(Group.objects.get_or_create(name=groups[role])[0])
        account.is_staff = role != "guest"
        account.is_manager = role == "manager"
        account.save(update_fields=["is_staff", "is_manager"])
        return Response(self.get_serializer(account).data)


from staff.models import Staff
from rooms.models import Amenity, RoomImage
from .serializers import AmenitySerializer, StaffSerializer


class StaffDirectory(viewsets.ModelViewSet):
    permission_classes = [ManagerOnly]
    serializer_class = StaffSerializer
    queryset = Staff.objects.order_by("last_name", "first_name")
    http_method_names = ["get", "post", "patch", "head", "options"]


class Amenities(viewsets.ModelViewSet):
    permission_classes = [ManagerOnly]
    serializer_class = AmenitySerializer
    queryset = Amenity.objects.order_by("name", "pk")


from rooms.photo_api import RoomPhotoInput


class RoomPhotos(viewsets.ModelViewSet):
    permission_classes = [ManagerOnly]
    serializer_class = RoomPhotoInput
    queryset = RoomImage.objects.order_by("room_id", "pk")


class RecordDetail(serializers.Serializer):
    id=serializers.IntegerField()
    label=serializers.CharField()
    detail=serializers.CharField()


@extend_schema(responses=RecordDetail(many=True))
@api_view(["GET"])
@permission_classes([ManagerOnly])
def dashboard_records(request):
    period=request.query_params.get("days","1")
    metric=request.query_params.get("metric")
    if period not in ("1","7","30"):
        raise serializers.ValidationError("Invalid period.")
    now=timezone.now()
    today=timezone.localdate(now, ZoneInfo("Asia/Tehran"))
    end=today+timedelta(days=int(period))
    if metric=="overdue":
        rows=WorkTask.objects.filter(due_at__lt=now).exclude(state="approved").select_related("assignee").order_by("due_at")
        result=[{"id":r.pk,"label":r.title,"detail":r.assignee.username} for r in rows[:100]]
    elif metric=="approvals":
        rows=TaskEvent.objects.filter(action="approve",created_at__gte=now-timedelta(days=int(period))).select_related("task","actor").order_by("-created_at")
        result=[{"id":r.task_id,"label":r.task.title,"detail":r.actor.username} for r in rows[:100]]
    elif metric in ("arrivals","departures","nights"):
        rows=Booking.objects.filter(cancelled_at__isnull=True).select_related("room","guest").order_by("check_in","pk")
        if metric=="arrivals":
            rows=rows.filter(check_in__gte=today,check_in__lt=end)
        elif metric=="departures":
            rows=rows.filter(check_out__gte=today,check_out__lt=end)
        else:
            rows=rows.filter(room__is_available=True,check_in__lt=end,check_out__gt=today)
        result=[{"id":r.pk,"label":f"{r.room} · {r.guest.username}","detail":f"{r.check_in} — {r.check_out}"} for r in rows[:100]]
    else:
        raise serializers.ValidationError("Unknown metric.")
    return Response(result)
