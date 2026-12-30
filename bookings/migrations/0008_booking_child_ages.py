from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("bookings", "0007_booking_adults_booking_children")]
    operations = [
        migrations.AddField(
            model_name="booking", name="child_ages",
            field=models.JSONField(default=list, blank=True),
        )
    ]
