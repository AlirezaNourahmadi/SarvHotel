"""Run via manage.py shell < scripts/benchmark.py against a dedicated benchmark database."""

import json
import random
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from statistics import quantiles
from uuid import uuid4

from django.conf import settings
from django.db import connections
from rest_framework.test import APIClient
from accounts.models import Guest
from rooms.models import Room
from bookings.models import Booking

if settings.DATABASES["default"]["NAME"] != "hotel_benchmark" or Room.objects.exists():
    raise RuntimeError("Requires an empty hotel_benchmark database.")
guests = Guest.objects.bulk_create([Guest(username=f"bench-{i}") for i in range(1000)])
rooms = Room.objects.bulk_create(
    [Room(title=f"Room {i}", price_per_night=5000000) for i in range(100)]
)
Booking.objects.bulk_create(
    [
        Booking(
            guest=guests[i % 1000],
            room=rooms[i % 100],
            check_in=date(2035, 1, 1) + timedelta(days=i // 100),
            check_out=date(2035, 1, 2) + timedelta(days=i // 100),
        )
        for i in range(5000)
    ]
)
settings.ALLOWED_HOSTS = ["testserver"]


def run_client(index, deadline):
    client = APIClient()
    client.force_authenticate(guests[index])
    result = {"read": [], "write": [], "errors": 0}
    i = 0
    while time.monotonic() < deadline:
        write = i % 10 == 9
        start = time.perf_counter()
        if write:
            arrival = date(2050, 1, 1) + timedelta(days=i // 10)
            response = client.post(
                "/api/v1/bookings/",
                {
                    "room": rooms[index].pk,
                    "check_in": arrival,
                    "check_out": arrival + timedelta(days=1),
                },
            )
        else:
            response = client.get(f"/api/v1/rooms/{rooms[(index + i) % 100].pk}/")
        result["write" if write else "read"].append(
            (time.perf_counter() - start) * 1000
        )
        if response.status_code not in (200, 201):
            result["errors"] += 1
        i += 1
    connections.close_all()
    return result


APIClient().get("/api/v1/rooms/")
deadline = time.monotonic() + 300
with ThreadPoolExecutor(max_workers=10) as pool:
    results = list(pool.map(lambda i: run_client(i, deadline), range(10)))
summary = {"errors": sum(r["errors"] for r in results)}
for k in ["read", "write"]:
    values = [v for r in results for v in r[k]]
    summary[k] = {
        "count": len(values),
        "p95_ms": round(quantiles(values, n=100)[94], 2),
    }
print(json.dumps(summary))
