"""Read-only checks through the local Next.js proxy. No writes or logins."""
import os
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from locust import HttpUser, between, events, task

ORIGIN = "http://127.0.0.1:13000"
TOKEN = os.getenv("SARV_LOAD_ACCESS")


class LocalUser(HttpUser):
    abstract = True
    host = ORIGIN
    wait_time = between(1, 2)

    def on_start(self):
        if self.host != ORIGIN:
            raise ValueError("This profile is limited to the local hotel preview.")
        self.client.trust_env = False

    def check(self, path, name, validate, **kwargs):
        with self.client.get(
            path, name=name, catch_response=True, timeout=6,
            allow_redirects=False, **kwargs
        ) as response:
            if response.status_code != 200:
                response.failure(f"HTTP {response.status_code}")
                return
            try:
                if not validate(response):
                    response.failure("Unexpected response content")
            except (ValueError, KeyError, TypeError, AttributeError):
                response.failure("Unexpected response schema")


class Guest(LocalUser):
    @task
    def home(self):
        self.check("/", "Home", lambda r: "خانه سرو" in r.text)

    @task
    def login_page(self):
        self.check("/login/guest", "Guest login page", lambda r: 'name="username"' in r.text)

    @task(2)
    def rooms(self):
        self.check("/api/v1/rooms/", "Catalog", lambda r: isinstance(r.json(), list)
                   and all("price_per_night" in item for item in r.json()))

    @task(3)
    def search(self):
        start = datetime.now(ZoneInfo("Asia/Tehran")).date() + timedelta(days=30)
        params = dict(arrival=start.isoformat(), departure=(start + timedelta(days=2)).isoformat(),
                      adults=2, children=1, price_max=8000000, room_type="junior_suite")
        def valid(response):
            rows = response.json()
            return isinstance(rows, list) and all(
                row["room_type"] == "junior_suite" and row["capacity"] >= 3
                and int(row["price_per_night"]) <= 8000000 for row in rows
            )
        self.check("/api/v1/rooms/", "Filtered availability", valid, params=params)


if TOKEN:
    class Manager(LocalUser):
        fixed_count = 1

        @task
        def summary(self):
            self.check("/api/v1/management/dashboard/?days=7", "Manager 7 days",
                       lambda r: r.json()["period_days"] == 7 and
                       "occupancy_percent" in r.json()["room_metrics"],
                       headers={"Authorization": "Bearer " + TOKEN})


@events.quitting.add_listener
def verify_run(environment, **kwargs):
    if not environment.stats.total.num_requests or environment.stats.total.num_failures:
        environment.process_exit_code = 1
