"""Normalize only Sarv seed and browser-test records, never arbitrary user data."""

import re
from collections import Counter
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.conf import settings
from accounts.models import Guest
from staff.models import Staff, WorkTask, TaskEvent
from procurement.models import Supplier, PurchaseOrder
from rooms.models import Room, Amenity

UID = r"[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}"
FIRST = "مریم سارا پارسا یاسمن کیوان نیلوفر امیر زهرا رامین شادی نگار نوید ریحانه شایان لیلا آریا نازنین احسان مهسا مهران".split()
LAST = "کیانی رستمی نوری شریفی حسینی مرادی اکبری نصیری رضایی ابراهیمی فرهادی جلالی موسوی قاسمی صالحی".split()
ROOMS = "ترنج شمعدانی شاه‌نشین یاس اقاقیا مهتاب آینه آفتاب شبنم نسترن ارغوان کاج یلدا بهار شب‌بو نرگس شمشاد نیلوفر".split()
GOODS = [
    "روتختی پنبه‌ای",
    "حوله حمام",
    "ملحفه دبل",
    "روبالشی نخی",
    "حوله دستی",
    "پتو مسافرتی",
    "پادری حمام",
]
TASKS = [
    "تعویض ملحفه",
    "کنترل نظافت",
    "بازبینی بالش‌ها",
    "تکمیل حوله‌ها",
    "آماده‌سازی تخت",
]
NAMES = {
    "manager": "مریم کیانی",
    "cleaner": "نرگس شریفی",
    "supplier": "کامران فلاح",
    "guest": "آرش حسینی",
    "receptionist": "سارا اکبری",
    "supervisor": "مهرداد مرادی",
    "service_provider": "بهروز راد",
}


def person(pk):
    return FIRST[pk % len(FIRST)], LAST[(pk // len(FIRST)) % len(LAST)]


class Command(BaseCommand):
    help = "Preview or apply Persian demo names in the local development database."

    def add_arguments(self, parser):
        parser.add_argument("--apply", action="store_true")

    @transaction.atomic
    def handle(self, *args, **opts):
        if not settings.DEBUG:
            raise CommandError("Development only")
        counts = Counter()

        def update(row, **values):
            if all(getattr(row, k) == v for k, v in values.items()):
                return
            counts[type(row).__name__] += 1
            if opts["apply"]:
                type(row).objects.filter(pk=row.pk).update(**values)

        for u in Guest.objects.filter(is_superuser=False):
            if (
                re.fullmatch(r"(demo|mobile|supplier|profile)-" + UID, u.username)
                and not u.is_staff
            ):
                first, last = person(u.pk)
                fields = dict(
                    first_name=first, last_name=last, username=f"{first}.{last}{u.pk}"
                )
                if u.email.endswith("@example.org"):
                    fields["email"] = f"guest{u.pk}@example.org"
                update(u, **fields)
            elif u.username.startswith("sarv-demo-") and not u.get_full_name():
                name = NAMES.get(u.username[10:])
                if name:
                    first, last = name.split()
                    update(u, first_name=first, last_name=last)
        for s in Staff.objects.filter(account=None, first_name__in=["Demo", "Updated"]):
            if (
                re.fullmatch(UID, s.last_name)
                and s.email == s.last_name + "@example.org"
            ):
                first, last = person(s.pk + 42)
                update(
                    s,
                    first_name=first,
                    last_name=last,
                    email=f"staff{s.pk}@example.org",
                )
        for r in Room.objects.all():
            if (
                re.fullmatch(UID, r.title or "")
                and not r.is_available
                and r.title_en in ("", r.title + " English")
            ):
                update(
                    r,
                    title=ROOMS[(r.pk - 4) % len(ROOMS)],
                    title_en=f"Room {100+r.pk}",
                    bed_type="دو تخت یک‌نفره",
                    bed_type_en="Twin",
                )
            elif r.demo_photo and r.title in (
                "سرو · Courtyard Double",
                "انار · Garden Suite",
                "نارنج · Family Suite",
            ):
                fa, en = r.title.split(" · ")
                update(
                    r,
                    title={
                        "سرو": "دبل سرو",
                        "انار": "سوئیت انار",
                        "نارنج": "خانوادگی نارنج",
                    }[fa],
                    title_en=en,
                )
        for a in Amenity.objects.all():
            fa = {
                "Wi-Fi": "وای‌فای",
                "AC": "تهویه مطبوع",
                "Safe": "گاوصندوق",
                "Minibar": "مینی‌بار",
                "Balcony": "بالکن",
            }.get(a.name)
            if (
                fa
                and a.room_set.filter(
                    demo_photo__in=["/sarv.jpg", "/anar.jpg", "/narenj.jpg"]
                ).exists()
            ):
                update(a, name=fa, name_en=a.name)
        for s in Supplier.objects.select_related("account"):
            if re.fullmatch(UID, s.company) and s.account.email.endswith(
                "@example.org"
            ):
                update(s, company="نساجی " + ROOMS[s.pk % len(ROOMS)])
            elif (
                s.company == "Sarv Demo Linen"
                and s.account.username == "sarv-demo-supplier"
            ):
                update(s, company="نساجی کویر یزد")
        for o in PurchaseOrder.objects.filter(created_by__username="sarv-demo-manager"):
            if re.fullmatch("Linen " + UID, o.description):
                update(o, description=GOODS[o.pk % len(GOODS)])
        for task in WorkTask.objects.filter(assignee__username="sarv-demo-cleaner"):
            if re.fullmatch("Check linen " + UID, task.title):
                update(
                    task,
                    title=TASKS[task.pk % len(TASKS)] + " اتاق " + str(100 + task.pk),
                    description="ملحفه، بالش و روکش تخت بررسی شود.",
                )
                for e in task.history.all():
                    if e.note in ("Checked bedding", "Replace linen"):
                        update(
                            e,
                            note=(
                                "ملحفه تعویض شود"
                                if e.note == "Replace linen"
                                else "وضعیت تخت بررسی شد"
                            ),
                        )
            elif task.title in ("Inspect courtyard room", "Prepare family suite"):
                update(
                    task,
                    title=(
                        "بازبینی اتاق حیاط"
                        if task.title.startswith("Inspect")
                        else "آماده‌سازی سوئیت خانوادگی"
                    ),
                    description="کنترل نظافت اتاق و تکمیل لوازم بهداشتی",
                )
        self.stdout.write(str(dict(counts)))
