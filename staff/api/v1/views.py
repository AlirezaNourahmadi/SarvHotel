from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action, api_view
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from accounts.api.v1.permissions import ManagerOnly, Delegated, allowed
from accounts.models import Guest
from staff.models import Staff, TaskEvent, TaskNotice, WorkTask

from .serializers import (
    Decision,
    NoticeSerializer,
    RosterEntry,
    StaffSerializer,
    TaskSerializer,
)


from .team import NewLogin
class StaffDirectory(viewsets.ModelViewSet):
    resource="staff"
    permission_classes = [Delegated]
    serializer_class = StaffSerializer
    queryset = Staff.objects.order_by("last_name", "first_name")
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]


    @action(detail=True,methods=["post"],permission_classes=[ManagerOnly],serializer_class=NewLogin)
    def login(self,request,pk=None):
        form=NewLogin(data=request.data,context={"employee":self.get_object().pk})
        form.is_valid(raise_exception=True)
        from django.core.exceptions import ValidationError
        try: return Response({"account":form.save().pk},status=201)
        except ValidationError as e: raise serializers.ValidationError(e.messages)
    def perform_destroy(self,instance):
        if instance.account_id or instance.payments.exists() or instance.contracts.exists():
            raise serializers.ValidationError("پرونده دارای حساب یا سابقه مالی است")
        instance.delete()

class Tasks(mixins.CreateModelMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = TaskSerializer

    def get_queryset(self):
        rows = WorkTask.objects.prefetch_related("history").order_by("due_at", "pk")
        user = self.request.user
        if not user.is_authenticated or not user.is_staff:
            return rows.none()
        return (
            rows
            if allowed(user,"tasks.r")
            else rows.filter(Q(assignee=user) | Q(reviewer=user))
        )

    @transaction.atomic
    def perform_create(self, serializer):
        actor = self.request.user
        if not allowed(actor,"tasks.c"):
            if (
                not actor.is_staff
                or not actor.groups.filter(name="supervisors").exists()
                or serializer.validated_data["reviewer"] != actor
            ):
                raise PermissionDenied()
        task = serializer.save()
        TaskEvent.objects.create(
            task=task, actor=actor, action="assigned", note=str(task.assignee_id)
        )

    @extend_schema(request=Decision, responses=TaskSerializer)
    @action(detail=True, methods=["post"])
    @transaction.atomic
    def decision(self, request, pk=None):
        task = get_object_or_404(self.get_queryset().select_for_update(), pk=pk)
        form = Decision(data=request.data)
        form.is_valid(raise_exception=True)
        data = form.validated_data
        choice, actor, note = data["action"], request.user, data.get("note", "")
        if choice == "submit":
            if actor.pk != task.assignee_id:
                raise PermissionDenied()
            if task.state not in ("assigned", "returned"):
                raise serializers.ValidationError("Work cannot be submitted.")
            task.state = "submitted"
        else:
            supervisor = (
                actor.pk == task.reviewer_id
                and (actor.groups.filter(name="supervisors").exists() or allowed(actor,"tasks.u"))
            )
            if actor.pk == task.assignee_id or not (actor.is_manager or supervisor):
                raise PermissionDenied()
            if choice == "reassign":
                from accounts.models import Guest

                worker = get_object_or_404(
                    Guest, pk=data.get("assignee"), is_active=True, is_staff=True
                )
                if worker.pk == task.reviewer_id or task.state == "approved":
                    raise serializers.ValidationError("Invalid reassignment.")
                note = f"{task.assignee_id} -> {worker.pk}. {note}"[:1000]
                task.assignee = worker
                task.state = "assigned"
            else:
                if task.state != "submitted" or (choice == "return" and not note):
                    raise serializers.ValidationError(
                        "Review requires submitted work and a reason for return."
                    )
                task.state = "approved" if choice == "approve" else "returned"
        task.save()
        TaskEvent.objects.create(task=task, actor=actor, worker=task.assignee, action=choice, note=note)
        return Response(TaskSerializer(WorkTask.objects.get(pk=pk)).data)


class Notices(viewsets.ReadOnlyModelViewSet):
    serializer_class = NoticeSerializer

    def get_queryset(self):
        actor = self.request.user
        if not actor.is_authenticated or not actor.is_staff:
            return TaskNotice.objects.none()
        return TaskNotice.objects.filter(recipient=actor).order_by("-created_at")


@extend_schema(responses=RosterEntry(many=True))
@api_view(["GET"])
def task_roster(request):
    actor = request.user
    if not allowed(actor,"tasks.c") and not allowed(actor,"services.u") and not allowed(actor,"tasks.u") and not (
        actor.is_staff and actor.groups.filter(name="supervisors").exists()
    ):
        raise PermissionDenied()
    staff = (
        Guest.objects.filter(is_active=True, is_staff=True)
        .prefetch_related("groups")
        .order_by("username")
    )
    return Response(
        [
            {
                "id": u.pk,
                "username": u.username,
                "can_review": u.is_manager
                or allowed(u,"tasks.u") or any(g.name == "supervisors" for g in u.groups.all()),
            }
            for u in staff
        ]
    )
