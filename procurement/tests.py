from django.test import TestCase
from rest_framework.test import APIClient
from accounts.models import Guest
from .models import Supplier


class ProcurementTests(TestCase):
    def test_supplier_visibility_and_delivery_review(self):
        manager = Guest.objects.create_user(username="manager", is_manager=True)
        seller = Guest.objects.create_user(username="supplier")
        stranger = Guest.objects.create_user(username="other")
        supplier = Supplier.objects.create(account=seller, company="Sample Linen")
        client = APIClient()
        client.force_authenticate(manager)
        root = "/api/v1/purchase-orders/"
        result = client.post(
            root,
            {"supplier": supplier.pk, "description": "Linen", "amount_toman": 25000},
        )
        self.assertEqual(result.status_code, 201)
        detail = f"{root}{result.data['id']}/"
        client.force_authenticate(stranger)
        self.assertEqual(client.get(detail).status_code, 404)
        client.force_authenticate(seller)
        for state in ("accepted", "delivered"):
            self.assertEqual(
                client.post(detail + "advance/", {"status": state}).status_code, 200
            )
        self.assertEqual(
            client.post(detail + "advance/", {"status": "received"}).status_code, 403
        )
        client.force_authenticate(manager)
        self.assertEqual(
            client.post(detail + "advance/", {"status": "received"}).status_code, 200
        )

    def test_budget_and_buyer(self):
        boss = Guest.objects.create_user(username="boss", is_manager=True)
        buyer = Guest.objects.create_user(username="buyer", is_staff=True)
        seller = Guest.objects.create_user(username="seller")
        supplier = Supplier.objects.create(account=seller, company="بازار")
        api = APIClient()
        api.force_authenticate(boss)
        url = "/api/v1/purchase-orders/"
        data = dict(
            supplier=supplier.pk,
            description="آبمیوه",
            amount_toman=50,
            buyer=buyer.pk,
            budget_toman=40,
        )
        self.assertEqual(api.post(url, data).status_code, 400)
        order = api.post(url, dict(data, budget_toman=60))
        self.assertEqual(order.status_code, 201)
        self.assertEqual(order.data["buyer_name"], "buyer")
        api.force_authenticate(seller)
        self.assertNotIn("budget_toman", api.get(url).data[0])
