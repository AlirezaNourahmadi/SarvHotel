from rest_framework import serializers

from accounts.api.v1.permissions import allowed
from staff.models import Staff, TaskEvent, TaskNotice, WorkTask


class StaffSerializer(serializers.ModelSerializer):
    def validate_account(self,value):
        if not self.context["request"].user.is_manager or (value and (not value.is_staff or value.is_superuser)):
            raise serializers.ValidationError("انتخاب حساب مجاز نیست")
        if self.instance and self.instance.account_id and value!=self.instance.account:
            raise serializers.ValidationError("حساب متصل قابل تغییر نیست")
        return value
    class Meta:
        model = Staff
        fields = "__all__"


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
            not allowed(reviewer,"tasks.u")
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


class NoticeSerializer(serializers.ModelSerializer):
    class Meta:
        model = TaskNotice
        fields = ["id", "task", "kind", "due_at", "created_at"]


class RosterEntry(serializers.Serializer):
    id = serializers.IntegerField()
    username = serializers.CharField()
    can_review = serializers.BooleanField()
