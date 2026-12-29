from django import forms
from .models import Booking


class BookingForm(forms.ModelForm):
    class Meta:
        model = Booking
        fields = ["check_in", "check_out"]

    def clean(self):
        data = super().clean()
        arrival = data.get("check_in")
        departure = data.get("check_out")
        if arrival and departure and departure <= arrival:
            self.add_error("check_out", "تاریخ خروج باید پس از تاریخ ورود باشد.")
        return data
