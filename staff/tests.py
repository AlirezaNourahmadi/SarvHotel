from django.test import TestCase
from django.contrib.auth.models import Group
from rest_framework.test import APIClient
from accounts.models import Guest
from .models import TaskEvent


class TaskReviewTests(TestCase):
    def test_return_correction_and_final_review(self):
        manager = Guest.objects.create_user(username="manager",is_manager=True)
        reviewer = Guest.objects.create_user(username="supervisor",is_staff=True)
        reviewer.groups.add(Group.objects.create(name="supervisors"))
        worker = Guest.objects.create_user(username="cleaner",is_staff=True)
        client = APIClient()
        client.force_authenticate(manager)
        res = client.post("/api/v1/tasks/",{"title":"Room inspection","description":"Check the linen and windows.",
                         "due_at":"2090-05-04T12:00:00Z","reviewer":reviewer.pk,"assignee":worker.pk})
        self.assertEqual(res.status_code,201,res.data)
        url = f"/api/v1/tasks/{res.data['id']}/decision/"
        client.force_authenticate(worker)
        self.assertEqual(client.post(url,{"action":"submit","note":"Windows checked."}).status_code,200)
        self.assertEqual(client.post(url,{"action":"approve"}).status_code,403)
        client.force_authenticate(reviewer)
        self.assertEqual(client.post(url,{"action":"return"}).status_code,400)
        self.assertEqual(client.post(url,{"action":"return","note":"Replace the linen."}).status_code,200)
        client.force_authenticate(worker)
        self.assertEqual(client.post(url,{"action":"submit"}).status_code,200)
        client.force_authenticate(reviewer)
        self.assertEqual(client.post(url,{"action":"approve"}).data["state"],"approved")
        self.assertEqual(TaskEvent.objects.count(),5)
