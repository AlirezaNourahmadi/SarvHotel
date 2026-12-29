from datetime import timedelta
from secrets import token_urlsafe
from django.contrib.auth.models import Group
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from accounts.models import Guest
from rooms.models import Room
from procurement.models import Supplier
from staff.models import WorkTask, TaskEvent


class Command(BaseCommand):
    help = "Add fictional Sarv House demo records. Existing records keep their values and passwords."

    @transaction.atomic
    def handle(self, *args, **options):
        for title, category, price, capacity in (
            ("سرو · Courtyard Double", "lux_double", 4400000, 2),
            ("انار · Garden Suite", "junior_suite", 7200000, 3),
            ("نارنج · Family Suite", "family_suite", 11500000, 4),
        ):
            Room.objects.get_or_create(title=title, defaults={"room_type":category,"price_per_night":price,"capacity":capacity})
        actors = {}
        for role in ("guest","manager","supervisor","cleaner","supplier"):
            username = "sarv-demo-"+role
            account, created = Guest.objects.get_or_create(username=username,defaults={
                "is_staff": role in ("manager","supervisor","cleaner"),"is_manager":role=="manager"})
            if created:
                password = token_urlsafe(16)
                account.set_password(password)
                account.save()
                self.stdout.write(f"{username} {password}")
                if role=="supervisor":
                    account.groups.add(Group.objects.get_or_create(name="supervisors")[0])
            actors[role] = account
        Supplier.objects.get_or_create(account=actors["supplier"],defaults={"company":"Sarv Demo Linen"})
        for title,desc in (("Inspect courtyard room","Check bed linen, windows and bathroom supplies."),
                           ("Prepare family suite","Prepare four places and report any maintenance issues.")):
            task, created = WorkTask.objects.get_or_create(title=title,assignee=actors["cleaner"],
                defaults={"description":desc,"reviewer":actors["supervisor"],"due_at":timezone.now()+timedelta(days=1)})
            if created: TaskEvent.objects.create(task=task,actor=actors["manager"],action="assigned",note=str(task.assignee_id))
