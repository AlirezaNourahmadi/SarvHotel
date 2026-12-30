from datetime import timedelta
from zoneinfo import ZoneInfo

from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.api.v1.permissions import ManagerOnly
from accounts.models import Guest
from bookings.models import Booking
from procurement.models import Supplier
from staff.models import TaskEvent, WorkTask

from .metrics import room_metrics, staff_activity
from .serializers import DashboardData, RecordDetail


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
            "week": [
                {"day": str(today + timedelta(days=i)),
                 "value": room_metrics(today + timedelta(days=i), 1)["occupancy_percent"]}
                for i in range(7)
            ],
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
                    "id", "username","first_name","last_name"
                )
            ),
            "suppliers": list(Supplier.objects.values("id", "company")),
        }
    )


@extend_schema(responses=RecordDetail(many=True))
@api_view(["GET"])
@permission_classes([ManagerOnly])
def dashboard_records(request):
    period = request.query_params.get("days", "1")
    metric = request.query_params.get("metric")
    if period not in ("1", "7", "30"):
        raise serializers.ValidationError("Invalid period.")
    now = timezone.now()
    today = timezone.localdate(now, ZoneInfo("Asia/Tehran"))
    end = today + timedelta(days=int(period))
    if metric == "overdue":
        rows = (
            WorkTask.objects.filter(due_at__lt=now)
            .exclude(state="approved")
            .select_related("assignee")
            .order_by("due_at")
        )
        result = [
            {"id": r.pk, "label": r.title, "detail": r.assignee.username}
            for r in rows[:100]
        ]
    elif metric == "approvals":
        rows = (
            TaskEvent.objects.filter(
                action="approve", created_at__gte=now - timedelta(days=int(period))
            )
            .select_related("task", "actor")
            .order_by("-created_at")
        )
        result = [
            {"id": r.task_id, "label": r.task.title, "detail": r.actor.username}
            for r in rows[:100]
        ]
    elif metric in ("arrivals", "departures", "nights"):
        rows = (
            Booking.objects.filter(cancelled_at__isnull=True)
            .select_related("room", "guest")
            .order_by("check_in", "pk")
        )
        if metric == "arrivals":
            rows = rows.filter(check_in__gte=today, check_in__lt=end)
        elif metric == "departures":
            rows = rows.filter(check_out__gte=today, check_out__lt=end)
        else:
            rows = rows.filter(
                room__is_available=True, check_in__lt=end, check_out__gt=today
            )
        result = [
            {
                "id": r.pk,
                "label": f"{r.room} · {r.guest.username}",
                "detail": f"{r.check_in} — {r.check_out}",
            }
            for r in rows[:100]
        ]
    else:
        raise serializers.ValidationError("Unknown metric.")
    return Response(result)
