from django.db import models

# Create your models here.


class Staff(models.Model):
    account = models.OneToOneField(
        "accounts.Guest", null=True, blank=True, on_delete=models.SET_NULL
    )

    ROLE_CHOICES = [
        ("RCPT", "Receptionist"),
        ("CLNR", "Cleaner"),
        ("MGMT", "Manager"),
        ("SVP", "Service Provider"),
    ]

    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    job_title = models.CharField(max_length=100, blank=True)
    role = models.CharField(max_length=4, choices=ROLE_CHOICES)
    phone_number = models.CharField(max_length=15)
    email = models.EmailField(unique=True)
    hire_date = models.DateField()

    def __str__(self):
        return f"{self.first_name}  {self.last_name} - {self.get_role_display()}"


class WorkTask(models.Model):
    title = models.CharField(max_length=140)
    description = models.TextField()
    assignee = models.ForeignKey(
        "accounts.Guest", on_delete=models.PROTECT, related_name="assigned_tasks"
    )
    reviewer = models.ForeignKey(
        "accounts.Guest", on_delete=models.PROTECT, related_name="review_tasks"
    )
    due_at = models.DateTimeField()
    state = models.CharField(
        max_length=12,
        choices=[(v, v) for v in ("assigned", "submitted", "returned", "approved")],
        default="assigned",
    )


class TaskEvent(models.Model):
    worker = models.ForeignKey(
        "accounts.Guest",
        null=True,
        on_delete=models.PROTECT,
        related_name="work_events",
    )
    task = models.ForeignKey(WorkTask, related_name="history", on_delete=models.PROTECT)
    actor = models.ForeignKey("accounts.Guest", on_delete=models.PROTECT)
    action = models.CharField(max_length=20)
    note = models.CharField(max_length=1000, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class TaskNotice(models.Model):
    task = models.ForeignKey(WorkTask, on_delete=models.PROTECT)
    recipient = models.ForeignKey("accounts.Guest", on_delete=models.PROTECT)
    kind = models.CharField(
        max_length=12, choices=[("reminder", "Reminder"), ("escalation", "Escalation")]
    )
    due_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["task", "recipient", "kind", "due_at"],
                name="unique_task_notice",
            )
        ]


class HotelRole(models.Model):
    code = models.SlugField(unique=True)
    name = models.CharField(max_length=100)
    responsibilities = models.TextField()


class AccessRole(models.Model):
    name = models.CharField(max_length=100, unique=True)
    grants = models.JSONField(default=list)
    members = models.ManyToManyField(
        "accounts.Guest", related_name="access_roles", blank=True
    )


class Contract(models.Model):
    employee = models.ForeignKey(
        Staff, on_delete=models.PROTECT, related_name="contracts"
    )
    start = models.DateField()
    end = models.DateField()
    monthly_salary = models.PositiveBigIntegerField()


class SalaryPayment(models.Model):
    employee = models.ForeignKey(
        Staff, on_delete=models.PROTECT, related_name="payments"
    )
    paid_on = models.DateField()
    amount = models.PositiveBigIntegerField()
    reference = models.CharField(max_length=100, unique=True)
    recorded_by = models.ForeignKey("accounts.Guest", on_delete=models.PROTECT)
    recorded_at = models.DateTimeField(auto_now_add=True)
