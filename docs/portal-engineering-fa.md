# یادداشت فنی رابط و پنل

## راه‌اندازی محلی

از ریشه پروژه طبق [راهنمای اجرا](local-compose.md) متغیرهای خصوصی محیط را تنظیم کنید. در همان محیط دستورهای زیر را اجرا کنید. حساب‌های نمونه فقط برای محیط توسعه هستند.

```sh
docker compose --profile jobs up --build -d
docker compose exec api python manage.py seed_hotel_demo
docker compose exec api python manage.py test
docker compose exec api python manage.py makemigrations --dry-run --check
cd frontend
npm ci
PLAYWRIGHT_CHANNEL=chrome npx playwright test
```

برای اجرای کامل آزمون‌های نقش‌دار، متغیرهای SARV_MANAGER_PASSWORD، SARV_SUPPLIER_PASSWORD، SARV_SUPERVISOR_PASSWORD و SARV_CLEANER_PASSWORD را از رمزهای خصوصی محیط دمو تنظیم کنید. بدون آن‌ها بعضی آزمون‌ها رد می‌شوند یا اجرا نمی‌شوند. آزمون مرورگر به سه اتاق نمونه متکی است و حساب، رزرو لغوشده، کار و سفارش آزمایشی می‌سازد. روی دادهٔ واقعی اجرا نکنید.

## مسیرها و نشست

- مسیرهای واقعی Next.js در frontend/app/(hotel) تعریف شده‌اند. layout مشترک، hotel.jsx را بین جابه‌جایی‌ها نگه می‌دارد. مسیر جاری مشخص می‌کند کدام نما ساخته شود. تغییر صفحه در همان برگه وضعیت انتخاب اتاق و توکن‌های حافظه را نگه می‌دارد. در بارگذاری مجدد، /session از کوکی HttpOnly با SameSite سخت‌گیرانه و شناسهٔ برگه برای تمدید نشست استفاده می‌کند. توکن دسترسی در حافظه است. در استقرار HTTPS، مبدأ و Host باید یکسان باشند.
- صفحه‌های ورود مستقل‌اند. همه از POST /api/v1/token/ و GET /api/v1/me/ استفاده می‌کنند. در صورت ناسازگاری درگاه، کلاینت درخواست خروج می‌فرستد و نشست را نگه نمی‌دارد. این بررسی جای مجوزهای Django را نمی‌گیرد. اولویت انتخاب در حساب‌های چندگروهی طبق roleOf در desk.jsx است.
- flags جدید is_cleaner و is_provider از عضویت گروه‌های cleaners و service providers برای کارکنان به دست می‌آیند. بررسی مجوز عملیات در سرور انجام می‌شود. حساب تأمین‌کننده به رکورد Supplier وابسته است.
- explore.jsx جست‌وجو، فیلتر و بازگشت از ورود را مدیریت می‌کند. stay-actions.jsx درخواست خدمت و نظر را می‌فرستد. desk.jsx منوی مجاز، operations.jsx گزارش و سفارش، task-board.jsx گردش کار و management.jsx فرم‌های مدیریتی را ارائه می‌کنند.

| مسیر رابط | منبع داده با پیشوند /api/v1/ |
|---|---|
| / | rooms/ و bookings/ |
| /dashboard | management/dashboard/ و management/dashboard/records/ |
| /dashboard/reception | reception/ و عملیات arrive و depart |
| /dashboard/rooms | management/rooms/ و management/images/ |
| /dashboard/amenities | management/amenities/ |
| /dashboard/services | stay-services/ و task-roster/ |
| /dashboard/tasks | tasks/ و notices/ |
| /dashboard/orders | purchase-orders/ و advance |
| /dashboard/accounts | management/accounts/ و role |
| /dashboard/staff | management/staff/ |
| /dashboard/suppliers | management/suppliers/ |
| /dashboard/finance | management/finance/ و charges/ |

[مستند زنده API](http://127.0.0.1:18080/api/v1/docs/) و [قرارداد OpenAPI](openapi.yaml) شامل فیلدها هستند. مسیرها از پراکسی Next به Django می‌رسند. هنگام تغییر فیلدهای پاسخ، قرارداد را دوباره تولید و با نسخه قبلی مقایسه کنید.

## مرزهای نسخه

گزارش برای تصمیم‌های عملیاتی است. حسابداری قطعی و تسویه بانکی،  در این پنل پیاده نشده‌اند. برای امور مالی، تفاوت مبلغ رزرو، وضعیت آزمایشی و سفارش خرید را حفظ کنید. جست‌وجوی بخش‌های مدیریت روی ردیف‌های دریافت‌شده در مرورگر انجام می‌شود.
