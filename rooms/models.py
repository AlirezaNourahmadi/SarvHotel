from django.db import models

# Amenity model
class Amenity(models.Model):
    name_en = models.CharField(max_length=100, blank=True)
    name = models.CharField(max_length=100)

    def __str__(self):
        return self.name

class Room(models.Model):
    title_en = models.CharField(max_length=100, blank=True)
    description_en = models.TextField(blank=True)
    bed_type_en = models.CharField(max_length=100, blank=True)
    view_en = models.CharField(max_length=100, blank=True)
    ROOM_TYPES = [
        ('twin','تویین'),
        ('lux_double', 'اتاق دبل لوکس'),
        ('suite_city', 'سوییت با منظره شهر'),
        ('single_modern', 'اتاق سینگل مدرن'),
        ('royal_king', 'رویال کینگ'),
        ('junior_suite', 'جونیور سوییت'),
        ('family_suite', 'سوییت خانوادگی'),
    ]
    
    title = models.CharField(max_length=100, null=True, blank=True)
    room_type = models.CharField(max_length=30, choices=ROOM_TYPES)
    bed_type = models.CharField(max_length=50, default="اتاق سینگل مدرن")
    size = models.IntegerField(help_text="متراژ بر حسب متر مربع", null=True, blank=True)
    capacity = models.IntegerField(null=True, blank=True, help_text="حداکثر تعداد نفرات")
    view = models.CharField(max_length=100, null=True, blank=True)
    demo_photo = models.CharField(max_length=100, blank=True, editable=False)
    description = models.TextField(null=True, blank=True)
    price_per_night = models.IntegerField(null=True, blank=True, help_text="قیمت هر شب به تومان")
    features = models.TextField(null=True, blank=True)  # JSON یا String ساده
    is_available = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    amenities = models.ManyToManyField(Amenity, blank=True)

    def __str__(self):
        return self.title or self.get_room_type_display()
    
    # عکس و گالری می‌تونه جدا باشه




# Model for storing multiple images per Room
class RoomImage(models.Model):
    room = models.ForeignKey(Room, on_delete=models.CASCADE, related_name='images')
    image = models.ImageField(upload_to='room_images/')
    caption = models.CharField(max_length=255, blank=True)

    def __str__(self):
        return f"Image for {self.room.title}"

class CatalogItem(models.Model):
    item=models.CharField(max_length=100,unique=True)
    category=models.CharField(max_length=80)
    specification=models.CharField(max_length=180,blank=True)
    unit=models.CharField(max_length=32)

class ClassItem(models.Model):
    category=models.CharField(max_length=80,blank=True)
    specification=models.CharField(max_length=180,blank=True)
    unit=models.CharField(max_length=32,blank=True)
    room_type = models.CharField(max_length=30, choices=Room.ROOM_TYPES)
    item = models.CharField(max_length=100)
    required = models.PositiveSmallIntegerField()

    class Meta:
        unique_together = ("room_type", "item")


class RoomStock(models.Model):
    specification=models.CharField(max_length=180,blank=True)
    room = models.ForeignKey(Room, on_delete=models.PROTECT)
    item = models.CharField(max_length=100)
    usable = models.PositiveSmallIntegerField()
    damaged = models.PositiveSmallIntegerField()
    note = models.CharField(max_length=250, blank=True)
    inspected_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("room", "item")
