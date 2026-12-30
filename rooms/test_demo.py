from io import StringIO
from uuid import uuid4
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase
from accounts.models import Guest


class DemoTest(TestCase):
    def test_preview_apply_and_repeat(self):
        username = "demo-" + str(uuid4())
        demo = Guest.objects.create_user(username=username)
        regular = Guest.objects.create_user(username="long-english-name")
        with self.settings(DEBUG=False), self.assertRaises(CommandError):
            call_command("persian_demo", apply=True)
        with self.settings(DEBUG=True):
            call_command("persian_demo", stdout=StringIO())
            demo.refresh_from_db()
            self.assertEqual(demo.username, username)
            call_command("persian_demo", apply=True, stdout=StringIO())
            demo.refresh_from_db()
            self.assertTrue(demo.get_full_name())
            regular.refresh_from_db()
            self.assertEqual(regular.username, "long-english-name")
            out = StringIO()
            call_command("persian_demo", apply=True, stdout=out)
            self.assertEqual(out.getvalue().strip(), "{}")
