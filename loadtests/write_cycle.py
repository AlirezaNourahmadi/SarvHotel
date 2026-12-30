"""Only the disposable Compose rehearsal may supply the per-run guest secret."""
import itertools
import os
from datetime import date, timedelta
from uuid import uuid4

from locust import HttpUser, between, events, task
from locust.exception import StopUser

HOST = "http://127.0.0.1:18181"
counter = itertools.count()
password = os.environ["SARV_DISPOSABLE_GUEST"]


class ReservationUser(HttpUser):
    host = HOST
    wait_time = between(2, 3)

    def request(self, method, path, label, expected, body=None, check=None):
        with self.client.request(
            method, "/api/v1/" + path, name=label, json=body, timeout=8,
            allow_redirects=False, catch_response=True
        ) as response:
            if response.status_code != expected:
                response.failure(f"Unexpected HTTP {response.status_code}")
                return None
            try:
                data = response.json()
                if check and not check(data):
                    response.failure("Unexpected business state")
                    return None
                return data
            except (TypeError, ValueError, KeyError):
                response.failure("Invalid API response")

    def on_start(self):
        if self.host != HOST:
            raise StopUser()
        self.client.trust_env = False
        pair = self.request("POST", "token/", "Demo login", 200,
                            dict(username="sarv-demo-guest", password=password))
        if not pair:
            raise StopUser()
        self.client.headers["Authorization"] = "Bearer " + pair["access"]
        rooms = self.request("GET", "rooms/", "Read inventory", 200)
        if not rooms:
            raise StopUser()
        self.room = rooms[0]["id"]

    @task
    def cycle(self):
        arrival = date.today() + timedelta(days=90 + next(counter))
        data = self.request("POST", "bookings/", "Reserve", 201,
                            dict(room=self.room, check_in=arrival.isoformat(),
                                 check_out=(arrival + timedelta(days=1)).isoformat()))
        if not data:
            return
        path = f"bookings/{data['id']}/"
        payload = dict(request_id=str(uuid4()), outcome="paid")
        for label in ["Simulated payment", "Replay same payment"]:
            self.request("POST", path + "simulated-payment/", label, 200, payload,
                         lambda r: r["state"] == "paid")
        self.request("POST", path + "cancel/", "Cancel and refund", 200, {},
                     lambda r: r["cancelled_at"] and r["simulated_state"] == "refunded")


@events.quitting.add_listener
def verify(environment, **kwargs):
    stats = environment.stats
    completed = stats.get("Cancel and refund", "POST").num_requests
    if not completed or stats.total.num_failures or completed != stats.get("Reserve", "POST").num_requests:
        environment.process_exit_code = 1
