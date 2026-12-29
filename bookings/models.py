from django.db import models
from django.conf import settings
from rooms.models import Room
# Create your models here.

class Booking(models.Model):
    guest = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    room = models.ForeignKey(Room, on_delete=models.CASCADE)
    check_in = models.DateField()
    check_out = models.DateField()
    cancelled_at = models.DateTimeField(null=True, blank=True)
    quoted_total_toman = models.PositiveBigIntegerField(null=True, editable=False)
    arrived_at = models.DateTimeField(null=True, editable=False)
    departed_at = models.DateTimeField(null=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return f"{self.guest.username} - Room {self.room_id} ({self.check_in} + {self.check_out})"
    