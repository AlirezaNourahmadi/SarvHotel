from drf_spectacular.utils import extend_schema
from datetime import timedelta
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied
from accounts.api.v1.permissions import RESOURCES, ManagerOnly, Delegated
from accounts.models import Guest
from staff.models import AccessRole, Contract, SalaryPayment, Staff, TaskEvent, WorkTask
from django.contrib.auth.password_validation import validate_password


class RoleForm(serializers.ModelSerializer):
    grants = serializers.ListField(
        child=serializers.ChoiceField(
            choices=[k + "." + op for k, ops in RESOURCES.items() for op in ops]
        )
    )
    members = serializers.PrimaryKeyRelatedField(many=True, read_only=True)

    class Meta:
        model = AccessRole
        fields = ["id", "name", "grants", "members"]


class Assignment(serializers.Serializer):
    account = serializers.IntegerField()
    roles = serializers.PrimaryKeyRelatedField(
        many=True, queryset=AccessRole.objects.all()
    )


class Roles(viewsets.ModelViewSet):
    permission_classes = [ManagerOnly]
    serializer_class = RoleForm
    queryset = AccessRole.objects.prefetch_related("members").order_by("name")

    @extend_schema(responses=dict)
    @action(detail=False)
    def catalog(self, request):
        return Response(RESOURCES)

    @action(detail=False, methods=["post"], serializer_class=Assignment)
    @transaction.atomic
    def assign(self, request):
        form = Assignment(data=request.data)
        form.is_valid(raise_exception=True)
        data = form.validated_data
        user = (
            Guest.objects.select_for_update()
            .filter(
                pk=data["account"],
                is_superuser=False,
                is_manager=False,
                is_active=True,
                is_staff=True,
            )
            .first()
        )
        if not user or user == request.user:
            raise PermissionDenied()
        user.access_roles.set(data["roles"])
        return Response(
            {
                "account": user.id,
                "roles": list(user.access_roles.values_list("id", flat=True)),
            }
        )

    def perform_destroy(self, instance):
        if instance.members.exists():
            raise serializers.ValidationError("Remove assignments first.")
        instance.delete()


class ContractForm(serializers.ModelSerializer):
    monthly_salary = serializers.IntegerField(min_value=1, max_value=10**14)

    class Meta:
        model = Contract
        fields = "__all__"

    def validate(self, data):
        def val(key):
            return data.get(key, getattr(self.instance, key, None))

        if self.instance and val("employee") != self.instance.employee:
            raise serializers.ValidationError("Employee cannot change.")
        Staff.objects.select_for_update().get(pk=val("employee").pk)
        overlap = Contract.objects.filter(
            employee=val("employee"), start__lte=val("end"), end__gte=val("start")
        ).exclude(pk=getattr(self.instance, "pk", None))
        if val("end") < val("start") or overlap.exists():
            raise serializers.ValidationError("بازه قرارداد نامعتبر یا تکراری است")
        return data


class Contracts(viewsets.ModelViewSet):
    resource = "contracts"
    permission_classes = [Delegated]
    serializer_class = ContractForm
    queryset = Contract.objects.order_by("-start")

    @transaction.atomic
    def create(self, *a, **kw):
        return super().create(*a, **kw)

    @transaction.atomic
    def update(self, *a, **kw):
        return super().update(*a, **kw)


class PaymentForm(serializers.ModelSerializer):
    amount = serializers.IntegerField(min_value=1, max_value=10**14)

    class Meta:
        model = SalaryPayment
        fields = "__all__"
        read_only_fields = ["recorded_by", "recorded_at"]

    def validate_paid_on(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("تاریخ پرداخت در آینده است")
        return value


class Payments(viewsets.ModelViewSet):
    resource = "payments"
    permission_classes = [Delegated]
    serializer_class = PaymentForm
    queryset = SalaryPayment.objects.order_by("-paid_on", "-pk")
    http_method_names = ["get", "post", "options", "head"]

    def perform_create(self, serializer):
        serializer.save(recorded_by=self.request.user)


class Report(viewsets.ViewSet):
    resource = "performance"
    permission_classes = [Delegated]

    @extend_schema(responses=dict)
    def list(self, request):
        today = timezone.localdate()
        start = today.replace(day=1)
        previous = (start - timedelta(days=1)).replace(day=1)
        rows = {}
        for employee in Staff.objects.all():
            rows[employee.account_id or -employee.pk] = dict(
                employee=employee.pk,
                name=employee.first_name + " " + employee.last_name,
                linked=bool(employee.account_id),
                current=0,
                previous=0,
                returns=[],
                pending=[],
            )
        # A login may predate its personnel file. Never infer identity by name.
        for user in Guest.objects.filter(
            is_staff=True, is_active=True, is_superuser=False
        ).exclude(pk__in=[key for key in rows if key > 0]):
            rows[user.pk] = dict(
                employee=None,
                login=user.pk,
                name=user.get_full_name() or user.username,
                linked=True,
                current=0,
                previous=0,
                returns=[],
                pending=[],
            )
        # Old review events have no worker FK. Resolve them from the submitting actor.
        authors = {}
        for e in (
            TaskEvent.objects.filter(action__in=["submit", "approve", "return"])
            .select_related("task")
            .order_by("pk")
        ):
            if e.action == "submit":
                authors[e.task_id] = e.actor_id
                continue
            row = rows.get(e.worker_id or authors.get(e.task_id, e.task.assignee_id))
            day = timezone.localdate(e.created_at)
            if not row or day < previous or day > today:
                continue
            if e.action == "approve":
                row["current" if day >= start else "previous"] += 1
            else:
                row["returns"].append(
                    dict(id=e.task_id, title=e.task.title, note=e.note, date=day)
                )
        for task in WorkTask.objects.exclude(state="approved"):
            if task.assignee_id in rows:
                rows[task.assignee_id]["pending"].append(
                    dict(
                        id=task.pk,
                        title=task.title,
                        state=task.state,
                        late=task.due_at < timezone.now(),
                    )
                )
        return Response(
            dict(
                start=start,
                previous=previous,
                today=today,
                rows=sorted(rows.values(), key=lambda row: not row["linked"]),
            )
        )


class NewLogin(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(
        write_only=True, trim_whitespace=False, min_length=10
    )

    @transaction.atomic
    def save(self):
        employee = Staff.objects.select_for_update().get(pk=self.context["employee"])
        if employee.account_id:
            raise serializers.ValidationError("Already linked")
        data = self.validated_data
        user = Guest(
            username=data["username"],
            email=employee.email,
            first_name=employee.first_name,
            last_name=employee.last_name,
            is_staff=True,
        )
        user.full_clean(exclude=["password"])
        validate_password(data["password"], user)
        user.set_password(data["password"])
        user.save()
        employee.account = user
        employee.save()
        return user
