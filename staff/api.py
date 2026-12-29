from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import serializers, viewsets, mixins
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from drf_spectacular.utils import extend_schema
from .models import TaskEvent, WorkTask


class HistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = TaskEvent
        fields = ["actor", "action", "note", "created_at"]


class TaskSerializer(serializers.ModelSerializer):
    history = HistorySerializer(many=True, read_only=True)

    class Meta:
        model = WorkTask
        fields = [
            "id",
            "title",
            "description",
            "assignee",
            "reviewer",
            "due_at",
            "state",
            "history",
        ]
        read_only_fields = ["state"]

    def validate(self, attrs):
        worker, reviewer = attrs["assignee"], attrs["reviewer"]
        if not worker.is_active or not worker.is_staff:
            raise serializers.ValidationError("Assignee must be active staff.")
        if worker == reviewer or not reviewer.is_active or not reviewer.is_staff:
            raise serializers.ValidationError("Select an independent active reviewer.")
        if (
            not reviewer.is_manager
            and not reviewer.groups.filter(name="supervisors").exists()
        ):
            raise serializers.ValidationError(
                "Reviewer must be a manager or supervisor."
            )
        return attrs


class Decision(serializers.Serializer):
    action = serializers.ChoiceField(
        choices=["submit", "return", "approve", "reassign"]
    )
    note = serializers.CharField(max_length=1000, required=False, allow_blank=True)
    assignee = serializers.IntegerField(min_value=1, required=False)


class Tasks(mixins.CreateModelMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = TaskSerializer

    def get_queryset(self):
        rows = WorkTask.objects.prefetch_related("history").order_by("due_at", "pk")
        user = self.request.user
        if not user.is_authenticated or not user.is_staff:
            return rows.none()
        return (
            rows
            if user.is_manager
            else rows.filter(Q(assignee=user) | Q(reviewer=user))
        )

    @transaction.atomic
    def perform_create(self, serializer):
        actor = self.request.user
        if not actor.is_manager:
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
                and actor.groups.filter(name="supervisors").exists()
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
        TaskEvent.objects.create(task=task, actor=actor, action=choice, note=note)
        return Response(TaskSerializer(WorkTask.objects.get(pk=pk)).data)


from .models import TaskNotice


class NoticeSerializer(serializers.ModelSerializer):
    class Meta:
        model = TaskNotice
        fields = ["id", "task", "kind", "due_at", "created_at"]


class Notices(viewsets.ReadOnlyModelViewSet):
    serializer_class = NoticeSerializer

    def get_queryset(self):
        actor = self.request.user
        if not actor.is_authenticated or not actor.is_staff:
            return TaskNotice.objects.none()
        return TaskNotice.objects.filter(recipient=actor).order_by("-created_at")


from rest_framework.decorators import api_view
from accounts.models import Guest


class RosterEntry(serializers.Serializer):
    id = serializers.IntegerField()
    username = serializers.CharField()
    can_review = serializers.BooleanField()


@extend_schema(responses=RosterEntry(many=True))
@api_view(["GET"])
def task_roster(request):
    actor = request.user
    if not actor.is_manager and not (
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
                or any(g.name == "supervisors" for g in u.groups.all()),
            }
            for u in staff
        ]
    )
