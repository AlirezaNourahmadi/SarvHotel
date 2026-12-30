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
