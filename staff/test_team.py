from secrets import token_urlsafe

from django.test import TestCase
from django.utils import timezone
from datetime import timedelta
from rest_framework.test import APIClient
from accounts.models import Guest
from staff.models import Staff, WorkTask, TaskEvent


class TeamTests(TestCase):
    def setUp(self):
        self.manager = Guest.objects.create_user(username="boss", is_manager=True)
        self.worker = Guest.objects.create_user(username="worker", is_staff=True)
        self.api = APIClient()
        self.api.force_authenticate(self.manager)
        self.root = "/api/v1/management/"
        self.staff = Staff.objects.create(
            first_name="مینا",
            last_name="نوری",
            role="CLNR",
            account=self.worker,
            hire_date=timezone.localdate(),
            email="a@example.net",
        )

    def post(self, path, data, status=201):
        res = self.api.post(self.root + path + "/", data, format="json")
        self.assertEqual(res.status_code, status, res.content)
        return res.data

    def test_isolation(self):
        self.post("roles", dict(name="X", grants=["roles.c"]), 400)
        role = self.post("roles", dict(name="پذیرش شب", grants=["rooms.r", "rooms.c"]))
        self.post("roles/assign", dict(account=self.worker.pk, roles=[role["id"]]), 200)
        url = self.root + "roles/%s/" % role["id"]
        self.assertEqual(self.api.delete(url).status_code, 400)
        self.api.force_authenticate(self.worker)
        self.post("roles", dict(name="X", grants=[]), 403)
        room = self.post(
            "rooms",
            dict(title="یاس", room_type="lux_double", capacity=2, price_per_night=100),
        )
        path = self.root + "rooms/%s/" % room["id"]
        self.assertEqual(self.api.get(path).status_code, 200)
        self.assertEqual(self.api.patch(path, {"capacity": 4}).status_code, 403)
        self.assertEqual(self.api.delete(path).status_code, 403)
        self.assertEqual(self.api.get(self.root + "payments/").status_code, 403)
        self.api.force_authenticate(self.manager)
        self.assertEqual(
            self.api.patch(url, {"grants": ["rooms.d"]}, format="json").status_code, 200
        )
        self.api.force_authenticate(self.worker)
        self.assertEqual(self.api.get(path).status_code, 403)
        self.assertEqual(self.api.delete(path).status_code, 204)
        self.api.force_authenticate(self.manager)
        self.post("roles/assign", dict(account=self.worker.pk, roles=[]), 200)
        self.assertEqual(self.api.delete(url).status_code, 204)

    def test_contract(self):
        data = dict(
            employee=self.staff.pk,
            start="2026-01-01",
            end="2026-12-31",
            monthly_salary=100,
        )
        self.post("contracts", data)
        self.post("contracts", data, 400)
        pay = dict(
            employee=self.staff.pk, amount=10, paid_on="2025-01-01", reference="p1"
        )
        self.post("payments", pay)
        self.post("payments", pay, 400)
        self.assertEqual(
            self.api.delete(self.root + "staff/%s/" % self.staff.pk).status_code, 400
        )

    def test_report(self):
        now = timezone.now()
        task = WorkTask.objects.create(
            assignee=self.worker,
            reviewer=self.manager,
            title="نظافت",
            due_at=now,
            state="returned",
        )
        old = TaskEvent.objects.create(task=task, action="approve", actor=self.manager)
        TaskEvent.objects.filter(pk=old.pk).update(
            created_at=now.replace(day=1, hour=12) - timedelta(days=2)
        )
        TaskEvent.objects.create(
            task=task, actor=self.manager, action="return", note="ملحفه"
        )
        row = self.api.get(self.root + "performance/").json()["rows"][0]
        self.assertEqual((row["previous"], row["current"]), (1, 0))
        self.assertEqual(row["returns"][0]["note"], "ملحفه")

    def test_login(self):
        self.staff.account = None
        self.staff.save()
        path = "staff/%s/login" % self.staff.pk
        credentials = {"username": "test-login", "password": token_urlsafe(32)}
        created = self.post(path, credentials)
        account = Guest.objects.get(pk=created["account"])
        self.assertTrue(account.check_password(credentials["password"]))
        self.assertNotIn("password", created)
        self.post(path, credentials, 400)

    def test_read_only_operational_access(self):
        role = self.post(
            "roles",
            dict(
                name="بازرس",
                grants=[
                    "finance.r",
                    "reception.r",
                    "charges.r",
                    "orders.r",
                    "services.r",
                ],
            ),
        )
        self.post("roles/assign", dict(account=self.worker.pk, roles=[role["id"]]), 200)
        self.api.force_authenticate(self.worker)
        for endpoint in (
            "reception/",
            "charges/",
            "purchase-orders/",
            "stay-services/",
            "management/finance/",
        ):
            self.assertEqual(
                self.api.get("/api/v1/" + endpoint).status_code, 200, endpoint
            )
        for endpoint in (
            "reception/1/arrive/",
            "charges/",
            "charges/1/void/",
            "purchase-orders/",
            "stay-services/1/assign/",
        ):
            self.assertEqual(
                self.api.post("/api/v1/" + endpoint, {}, format="json").status_code,
                403,
                endpoint,
            )
        self.assertEqual(self.api.get(self.root + "contracts/").status_code, 403)
        self.assertEqual(self.api.get(self.root + "roles/").status_code, 403)

    def test_protected_accounts_and_multiple_roles(self):
        one = self.post("roles", dict(name="اموال", grants=["stock.r"]))
        two = self.post("roles", dict(name="حسابداری", grants=["payments.r"]))
        ids = [one["id"], two["id"]]
        self.post("roles/assign", dict(account=self.manager.pk, roles=ids), 403)
        self.post("roles/assign", dict(account=self.worker.pk, roles=ids), 200)
        self.api.force_authenticate(self.worker)
        for endpoint in ("payments/", "stock/"):
            self.assertEqual(self.api.get(self.root + endpoint).status_code, 200)
        self.post("payments", {}, 403)

    def test_work_is_visible_before_profile_link(self):
        self.staff.account = None
        self.staff.save()
        WorkTask.objects.create(
            assignee=self.worker,
            reviewer=self.manager,
            title="بازبینی",
            due_at=timezone.now(),
        )
        data = self.api.get(self.root + "performance/").json()["rows"]
        row = next(item for item in data if item.get("login") == self.worker.pk)
        self.assertIsNone(row["employee"])
        self.assertEqual(row["pending"][0]["title"], "بازبینی")
