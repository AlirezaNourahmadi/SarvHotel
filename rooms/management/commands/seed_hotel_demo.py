from datetime import timedelta
from .persian_demo import NAMES
from secrets import token_urlsafe
from django.contrib.auth.models import Group
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from accounts.models import Guest
from rooms.models import Room, Amenity
from procurement.models import Supplier
from staff.models import WorkTask, TaskEvent, HotelRole


class Command(BaseCommand):
    help = "Add fictional Sarv House demo records. Existing records keep their values and passwords."

    @transaction.atomic
    def handle(self, *args, **options):
        for title, old, category, price, capacity in (
            ("دبل سرو", "سرو · Courtyard Double", "lux_double", 4400000, 2),
            ("سوئیت انار", "انار · Garden Suite", "junior_suite", 7200000, 3),
            ("خانوادگی نارنج", "نارنج · Family Suite", "family_suite", 11500000, 4),
        ):
            room, _ = Room.objects.get_or_create(
                title=old if Room.objects.filter(title=old).exists() else title,
                defaults={
                    "room_type": category,
                    "title_en": old.split(" · ")[1],
                    "price_per_night": price,
                    "capacity": capacity,
                },
            )
            details = {
                "lux_double": (
                    "sarv",
                    32,
                    "یک تخت دبل",
                    "حیاط مرکزی",
                    "اتاقی دنج برای دو نفر، با نور صبح و چشم‌انداز حیاط مرکزی.",
                    ["Wi-Fi", "AC", "Safe"],
                ),
                "junior_suite": (
                    "anar",
                    48,
                    "دبل و مبل تخت‌خواب‌شو",
                    "باغ",
                    "نشیمن خصوصی کنار پنجره و فضایی آرام برای استراحت یا مطالعه.",
                    ["Wi-Fi", "AC", "Minibar", "Balcony"],
                ),
                "family_suite": (
                    "narenj",
                    68,
                    "دو تخت دبل",
                    "شهر",
                    "دو فضای خواب و نشیمن خانوادگی برای اقامت‌های طولانی‌تر.",
                    ["Wi-Fi", "AC", "Minibar", "Safe", "Balcony"],
                ),
            }
            slug, size, bed, view, description, features = details[category]
            if room.demo_photo in ("", "/bedroom.jpg"):
                room.demo_photo = f"/{slug}.jpg"
                room.size = room.size or size
                room.view = room.view or view
                room.description = room.description or description
                if room.bed_type == "اتاق سینگل مدرن":
                    room.bed_type = bed
                room.save(
                    update_fields=[
                        "demo_photo",
                        "size",
                        "view",
                        "description",
                        "bed_type",
                    ]
                )
                for feature in features:
                    amenity, _ = Amenity.objects.get_or_create(
                        name={
                            "Wi-Fi": "وای‌فای",
                            "AC": "تهویه مطبوع",
                            "Safe": "گاوصندوق",
                            "Minibar": "مینی‌بار",
                            "Balcony": "بالکن",
                        }.get(feature, feature),
                        defaults={"name_en": feature},
                    )
                    room.amenities.add(amenity)
        duties = {
            "manager": (
                "Hotel manager",
                "Review reservations, staffing, purchasing and exceptional charges.",
            ),
            "supervisor": (
                "Floor supervisor",
                "Assign work, inspect evidence and return incomplete work with instructions.",
            ),
            "receptionist": (
                "Receptionist",
                "Register arrivals, assign rooms, process departures and answer guest requests.",
            ),
            "cleaner": (
                "Room attendant",
                "Prepare rooms, replenish linen and report defects to the supervisor.",
            ),
            "service_provider": (
                "Service provider",
                "Fulfil assigned laundry and maintenance requests and record completion.",
            ),
        }
        for code, (name, description) in duties.items():
            HotelRole.objects.get_or_create(
                code=code, defaults={"name": name, "responsibilities": description}
            )
        actors = {}
        for role in (
            "guest",
            "manager",
            "supervisor",
            "cleaner",
            "receptionist",
            "service_provider",
            "supplier",
        ):
            username = "sarv-demo-" + role
            account, created = Guest.objects.get_or_create(
                username=username,
                defaults={"is_staff": role in duties, "is_manager": role == "manager"},
            )
            if created:
                account.first_name, account.last_name = NAMES[role].split()
                password = token_urlsafe(16)
                account.set_password(password)
                account.save()
                self.stdout.write(f"{username} {password}")
                if role == "receptionist":
                    account.groups.add(
                        Group.objects.get_or_create(name="receptionists")[0]
                    )
                if role == "supervisor":
                    account.groups.add(
                        Group.objects.get_or_create(name="supervisors")[0]
                    )
            if (
                role in ("cleaner", "service_provider")
                and account.is_staff
                and not account.groups.exists()
            ):
                name = "cleaners" if role == "cleaner" else "service providers"
                account.groups.add(Group.objects.get_or_create(name=name)[0])
            actors[role] = account
        Supplier.objects.get_or_create(
            account=actors["supplier"], defaults={"company": "نساجی کویر یزد"}
        )
        for title, desc in (
            (
                "بازبینی اتاق حیاط",
                "بررسی ملحفه، پنجره و لوازم بهداشتی",
            ),
            (
                "آماده‌سازی سوئیت خانوادگی",
                "آماده‌سازی چهار تخت و گزارش ایرادهای فنی",
            ),
        ):
            task, created = WorkTask.objects.get_or_create(
                title=title,
                assignee=actors["cleaner"],
                defaults={
                    "description": desc,
                    "reviewer": actors["supervisor"],
                    "due_at": timezone.now() + timedelta(days=1),
                },
            )
            if created:
                TaskEvent.objects.create(
                    task=task,
                    actor=actors["manager"],
                    action="assigned",
                    note=str(task.assignee_id),
                )
