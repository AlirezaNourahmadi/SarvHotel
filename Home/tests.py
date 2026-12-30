from io import BytesIO
from tempfile import TemporaryDirectory

from PIL import Image
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import Guest


class AppearanceTests(TestCase):
    def test_public_read_and_restricted_publish(self):
        client = APIClient()
        base = "/api/v1/site/"
        theme = client.get(base).json()
        client.force_authenticate(Guest.objects.create_user(username="manager", is_manager=True))
        self.assertEqual(client.post(base+"publish/", theme, format="json").status_code, 403)
        self.assertEqual(client.post(base+"images/", {}).status_code, 403)
        client.force_authenticate(Guest.objects.create_user(username="editor", is_superuser=True, is_staff=True))
        self.assertTrue(client.get("/api/v1/me/").json()["is_site_admin"])
        self.assertEqual(client.post(base+"publish/", dict(theme, primary="red"), format="json").status_code, 400)
        with TemporaryDirectory() as media, self.settings(MEDIA_ROOT=media):
            image = BytesIO()
            image.name = "courtyard.png"
            Image.new("RGB", (20, 20)).save(image, "PNG")
            image.seek(0)
            upload = client.post(base+"images/", {"image": image}, format="multipart")
            self.assertEqual(upload.status_code, 201)
            pk = upload.data["id"]
            theme.update(primary="#123456", labels={"en:Search": "Find"}, photos={"hero": pk})
            self.assertEqual(client.post(base+"publish/", theme, format="json").status_code, 200)
            client.force_authenticate(None)
            self.assertEqual(client.get(base).json(), theme)
            photo = client.get(f"{base}images/{pk}/")
            self.assertEqual(photo["Content-Type"], "image/webp")
            photo.close()

    def test_draft_privacy_and_versions(self):
        client = APIClient()
        base = "/api/v1/site/"
        initial = client.get(base).json()
        editor = Guest.objects.create_user(username="admin1", is_superuser=True)
        other = Guest.objects.create_user(username="admin2", is_superuser=True)
        for route in ("versions/", "draft/"):
            self.assertIn(client.get(base+route).status_code, [401, 403])
        client.force_authenticate(editor)
        block = dict(title="سرو", title_en="", text="", text_en="", visible=False,
                     placement="page", slug="story", image=None, button="", button_en="", link="/")
        theme = dict(initial, blocks=[block])
        for bad in ([block,block], [dict(block,link="//example.com")]):
            self.assertEqual(client.put(base+"draft/", dict(theme, blocks=bad), format="json").status_code,400)
        self.assertEqual(client.put(base+"draft/", theme, format="json").status_code,200)
        self.assertEqual(client.get(base).json(), initial)
        client.force_authenticate(other)
        self.assertEqual(client.get(base+"draft/").status_code,204)
        client.force_authenticate(editor)
        self.assertEqual(client.get(base+"draft/").json(),theme)
        for data in (theme, initial):
            self.assertEqual(client.post(base+"publish/",data,format="json").status_code,200)
            self.assertFalse(client.get(base).json().get("blocks"))
        self.assertEqual(client.get(base+"draft/").status_code,204)
        self.assertEqual(client.get(base+"versions/").json()[1]["content"],theme)
