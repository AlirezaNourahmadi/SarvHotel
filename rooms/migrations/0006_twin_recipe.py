from django.db import migrations


def seed(apps, schema_editor):
    catalog = apps.get_model("rooms", "CatalogItem")
    recipe = apps.get_model("rooms", "ClassItem")
    for item, category, spec, unit, qty in [
        ("شکلات", "یخچال", "تلخ ۶۰٪ · ۲۵ گرم", "بسته", 2),
        ("آبمیوه", "یخچال", "پرتقال · ۲۰۰ میلی‌لیتر", "پاکت", 2),
        ("آب معدنی", "یخچال", "۵۰۰ میلی‌لیتر", "بطری", 2),
        ("نوشابه", "یخچال", "کولا · ۳۳۰ میلی‌لیتر", "قوطی", 2),
        ("نوشیدنی مالت", "یخچال", "بدون الکل · ۳۳۰ میلی‌لیتر", "قوطی", 2),
        ("چراغ کنار تخت", "روشنایی", "مدل سرو L7 · LED گرم ۷ وات", "عدد", 2),
        ("یخچال", "تجهیزات", "مینی‌بار ۴۰ لیتری", "دستگاه", 1),
        ("تخت یک‌نفره", "مبلمان", "۹۰ × ۲۰۰ سانتی‌متر", "عدد", 2),
        ("بالش", "ملزومات خواب", "۵۰ × ۷۰ سانتی‌متر", "عدد", 4),
        ("حوله حمام", "بهداشتی", "پنبه‌ای سفید", "عدد", 2),
    ]:
        row = dict(item=item, category=category, specification=spec, unit=unit)
        catalog.objects.create(**row)
        recipe.objects.get_or_create(
            room_type="twin", item=item, defaults={**row, "required": qty}
        )


class Migration(migrations.Migration):
    dependencies = [("rooms", "0005_catalogitem_classitem_category_and_more")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
