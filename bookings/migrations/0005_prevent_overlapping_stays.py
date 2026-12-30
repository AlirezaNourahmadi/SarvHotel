from django.db import migrations


def install(apps, editor):
    if editor.connection.vendor != "postgresql":
        return
    editor.execute("CREATE EXTENSION IF NOT EXISTS btree_gist")
    editor.execute("""
        ALTER TABLE bookings_booking ADD CONSTRAINT booking_valid_dates
        CHECK (check_out > check_in)
    """)
    editor.execute("""
        ALTER TABLE bookings_booking ADD CONSTRAINT booking_room_no_overlap
        EXCLUDE USING gist (room_id WITH =, daterange(check_in, check_out, '[)') WITH &&)
        WHERE (cancelled_at IS NULL)
    """)


def uninstall(apps, editor):
    if editor.connection.vendor == "postgresql":
        editor.execute("ALTER TABLE bookings_booking DROP CONSTRAINT booking_room_no_overlap")
        editor.execute("ALTER TABLE bookings_booking DROP CONSTRAINT booking_valid_dates")


class Migration(migrations.Migration):
    dependencies = [("bookings", "0004_booking_arrived_at_booking_departed_at")]
    operations = [migrations.RunPython(install, uninstall)]
