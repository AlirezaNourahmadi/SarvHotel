from django.conf import settings
from django.db import models


class Supplier(models.Model):
    account = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    company = models.CharField(max_length=150)


class PurchaseOrder(models.Model):
    class Status(models.TextChoices):
        ISSUED = "issued", "Issued"
        ACCEPTED = "accepted", "Accepted"
        DELIVERED = "delivered", "Delivered"
        RECEIVED = "received", "Received"

    supplier = models.ForeignKey(Supplier, on_delete=models.PROTECT)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    buyer=models.ForeignKey(settings.AUTH_USER_MODEL,null=True,on_delete=models.PROTECT,related_name="assigned_purchases")
    budget_toman=models.PositiveBigIntegerField(null=True)
    description = models.CharField(max_length=250)
    amount_toman = models.PositiveBigIntegerField()
    status = models.CharField(max_length=16, choices=Status, default=Status.ISSUED)
    created_at = models.DateTimeField(auto_now_add=True)
