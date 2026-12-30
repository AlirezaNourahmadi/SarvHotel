from django.db import models

# Create your models here.


class Appearance(models.Model):
    content = models.JSONField(default=dict)
    published_at = models.DateTimeField(auto_now_add=True)
    author = models.ForeignKey("accounts.Guest", on_delete=models.PROTECT)


class SitePhoto(models.Model):
    image = models.ImageField(upload_to="site/%Y/%m/")


class SiteDraft(models.Model):
    author = models.OneToOneField("accounts.Guest", on_delete=models.CASCADE)
    content = models.JSONField(default=dict)
    updated_at = models.DateTimeField(auto_now=True)
