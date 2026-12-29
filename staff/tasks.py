from celery import shared_task
from django.core.management import call_command
from django.db import OperationalError


@shared_task(
    acks_late=True,
    autoretry_for=(OperationalError,),
    retry_backoff=True,
    retry_kwargs={"max_retries": 3},
    soft_time_limit=45,
    time_limit=60,
)
def refresh_due_notices():
    call_command("task_reminders")
