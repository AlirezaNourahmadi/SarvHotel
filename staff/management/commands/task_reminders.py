from datetime import timedelta
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone
from staff.models import WorkTask, TaskNotice


class Command(BaseCommand):
    help = "Queue one in-app due reminder and one overdue escalation per recipient and deadline."

    def add_arguments(self, parser):
        parser.add_argument("--lead-minutes", type=int, default=60)
        parser.add_argument("--grace-minutes", type=int, default=15)

    def handle(self, *args, **opts):
        lead, grace = opts["lead_minutes"], opts["grace_minutes"]
        if min(lead, grace) < 0:
            raise CommandError("Minutes must be non-negative.")
        now = timezone.now()
        tasks = WorkTask.objects.filter(
            due_at__lte=now + timedelta(minutes=lead)
        ).exclude(state="approved")
        created = 0
        for task in tasks.iterator(chunk_size=200):
            recipients = [("reminder", task.assignee_id)]
            if task.due_at <= now - timedelta(minutes=grace):
                recipients.append(("escalation", task.reviewer_id))
            for kind, recipient in recipients:
                _, added = TaskNotice.objects.get_or_create(
                    task=task, kind=kind, recipient_id=recipient, due_at=task.due_at
                )
                created += added
        self.stdout.write(f"{created} new notices")
