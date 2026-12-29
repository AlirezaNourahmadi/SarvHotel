from django.test import TestCase
from django.contrib.auth.models import Group
from rest_framework.test import APIClient
from accounts.models import Guest
from .models import TaskEvent


class TaskReviewTests(TestCase):
    def test_return_correction_and_final_review(self):
        manager = Guest.objects.create_user(username="manager", is_manager=True)
        reviewer = Guest.objects.create_user(username="supervisor", is_staff=True)
        reviewer.groups.add(Group.objects.create(name="supervisors"))
        worker = Guest.objects.create_user(username="cleaner", is_staff=True)
        client = APIClient()
        client.force_authenticate(manager)
        res = client.post(
            "/api/v1/tasks/",
            {
                "title": "Room inspection",
                "description": "Check the linen and windows.",
                "due_at": "2090-05-04T12:00:00Z",
                "reviewer": reviewer.pk,
                "assignee": worker.pk,
            },
        )
        self.assertEqual(res.status_code, 201, res.data)
        url = f"/api/v1/tasks/{res.data['id']}/decision/"
        client.force_authenticate(worker)
        self.assertEqual(
            client.post(
                url, {"action": "submit", "note": "Windows checked."}
            ).status_code,
            200,
        )
        self.assertEqual(client.post(url, {"action": "approve"}).status_code, 403)
        client.force_authenticate(reviewer)
        self.assertEqual(client.post(url, {"action": "return"}).status_code, 400)
        self.assertEqual(
            client.post(
                url, {"action": "return", "note": "Replace the linen."}
            ).status_code,
            200,
        )
        client.force_authenticate(worker)
        self.assertEqual(client.post(url, {"action": "submit"}).status_code, 200)
        client.force_authenticate(reviewer)
        self.assertEqual(
            client.post(url, {"action": "approve"}).data["state"], "approved"
        )
        self.assertEqual(TaskEvent.objects.count(), 5)

    def test_reminders_are_idempotent(self):
        from datetime import timedelta
        from django.core.management import call_command
        from django.utils import timezone
        from .models import WorkTask, TaskNotice

        worker = Guest.objects.create_user(username="example-worker", is_staff=True)
        reviewer = Guest.objects.create_user(
            username="example-reviewer", is_manager=True
        )
        WorkTask.objects.create(
            assignee=worker,
            reviewer=reviewer,
            title="Inspect",
            description="Inspect bed linen",
            due_at=timezone.now() - timedelta(hours=1),
        )
        for repeat in range(2):
            call_command("task_reminders")
        self.assertEqual(
            TaskNotice.objects.filter(recipient=worker, kind="reminder").count(), 1
        )
        self.assertEqual(
            TaskNotice.objects.filter(recipient=reviewer, kind="escalation").count(), 1
        )

    def test_reassignment_withdraws_old_access_and_records_history(self):
        from django.utils import timezone
        from .models import WorkTask
        manager=Guest.objects.create_user(username="lead",is_manager=True)
        old=Guest.objects.create_user(username="former",is_staff=True)
        new=Guest.objects.create_user(username="new",is_staff=True)
        task=WorkTask.objects.create(assignee=old,reviewer=manager,title="Check",description="Inspect",due_at=timezone.now())
        client=APIClient()
        client.force_authenticate(manager)
        url=f"/api/v1/tasks/{task.pk}/"
        self.assertEqual(client.post(url+"decision/",{"action":"reassign","assignee":new.pk}).status_code,200)
        client.force_authenticate(old)
        self.assertEqual(client.get(url).status_code,404)
        self.assertEqual(client.get("/api/v1/task-roster/").status_code,403)
        client.force_authenticate(new)
        self.assertEqual(client.get(url).data["history"][0]["actor"],manager.pk)
