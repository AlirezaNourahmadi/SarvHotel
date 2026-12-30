<div align="center">

# 🌲 SarvHotel | خانه سرو

**سامانهٔ رزرو، پذیرش و مدیریت عملیات هتل**

[راهنمای حساب مهمان، پرداخت، پذیرش، اموال و مدیریت ظاهر سایت](docs/sarvhotel-fa.md)

![Django](https://img.shields.io/badge/Django-API-124638) ![Next](https://img.shields.io/badge/Next.js-16-black) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-31648c) ![RTL](https://img.shields.io/badge/فارسی-RTL-b88945)

[راه‌اندازی](#start) · [اجزای پروژه](#map) · [پنل‌ها](#roles) · [آزمون‌ها](#test) · [انتشار](#release)

</div>

> پرداخت و بازپرداخت شبیه‌سازی می‌شوند. داده‌های نمونه ساختگی‌اند. در این محیط اطلاعات کارت یا مشخصات واقعی مسافر وارد نکنید.

<a id="start"></a>
![صفحهٔ اصلی خانه سرو](docs/previews/home.jpg)

| [داشبورد مدیریت](docs/previews/dashboard.jpg) | [گزارش گردش مالی](docs/previews/finance.jpg) |
|---|---|
| ![نمای کلی](docs/previews/dashboard.jpg) | ![امور مالی](docs/previews/finance.jpg) |

[نسخهٔ موبایل](docs/previews/mobile.jpg) · [گزارش آمادگی انتشار](docs/readiness-fa.md)

## ۱. از دریافت پروژه تا اولین رزرو

برای اجرای کامل Docker و Compose v2 لازم است. برای توسعهٔ مستقل رابط از Node.js 22 و برای ابزارهای پایتون از Python 3.12 استفاده کنید. دستورها در ریشهٔ مخزن و پوستهٔ Bash یا Zsh اجرا می‌شوند.

### محیط تازه

برای پایگاه داده موجود از همان فایل متغیرهای زمان ایجاد آن استفاده کنید. اگر اولین اجراست، یک فایل خصوصی بسازید و مسیر آن را نگه دارید.

```sh
umask 077
export HOTEL_ENV="$(mktemp "$HOME/.sarv-env.XXXXXX")"
printf 'DJANGO_SECRET_KEY=%s\nHOTEL_DB_PASSWORD=%s\n' "$(openssl rand -hex 48)" "$(openssl rand -hex 32)" > "$HOTEL_ENV"
echo "$HOTEL_ENV"
```

در نشست‌های بعدی HOTEL_ENV را به مسیر ذخیره‌شده تنظیم کنید. اگر فایل متغیرها دارید از همین مرحله شروع کنید.

```sh
export COMPOSE_ENV_FILES="$HOTEL_ENV"
docker compose --profile jobs config --quiet
docker compose --profile jobs up --build -d
docker compose --profile jobs ps
curl --retry 20 --retry-connrefused --retry-delay 2 -fsS http://127.0.0.1:18080/api/v1/rooms/
docker compose exec api python manage.py seed_hotel_demo
```

فرمان آخر گذرواژهٔ حساب‌های تازه را فقط هنگام ایجاد چاپ می‌کند. آن‌ها را خصوصی نگه دارید. برای ورود مدیر از sarv-demo-manager استفاده کنید. برای آزمایش رزرو یک حساب مهمان تازه بسازید.

۱. [اتاق‌ها](http://127.0.0.1:13000/#rooms) را باز کنید و تاریخ، نفرات، امکانات، نوع و محدودهٔ قیمت را تعیین کنید.

۲. اتاق را انتخاب کنید. جزئیات و مبلغ را بررسی کنید و پس از ورود رزرو را تأیید کنید.

۳. از رزروهای من، پرداخت آزمایشی را ثبت کنید. در برگهٔ جداگانه با نقش پذیرش وضعیت همان شماره رزرو را بررسی کنید.

۴. برای پایان جلسهٔ توسعه از فرمان توقف استفاده کنید. حجم‌های اطلاعاتی را حذف نکنید.

```sh
docker compose --profile jobs logs --tail 60 web api worker
docker compose --profile jobs down
```

<a id="map"></a>
## ۲. معماری و مالکیت داده‌ها

```mermaid
flowchart LR
  Browser["مرورگر"] --> Web["Next.js · 13000"]
  Web -->|/api/v1/| API["Django REST · 18080"]
  API --> PG[(PostgreSQL)]
  API --> Media[(hotel-media)]
  Beat["Celery Beat"] --> MQ["RabbitMQ"]
  MQ --> Worker["Celery worker"]
  Worker --> PG
```

| مسیر | مسئولیت |
|---|---|
| HotelMain | تنظیمات، ASGI و WSGI، مسیریابی، Celery و تجمیع نسخه‌های API |
| Home | نمای کلی مدیریت، شاخص‌های اشغال و جزئیات گزارش |
| accounts | ثبت‌نام، بازیابی، JWT، گروه‌ها و تغییر نقش |
| rooms | موجودی، ظرفیت، فیلترها، امکانات، تصاویر و دادهٔ دمو |
| bookings | کنترل تداخل اقامت، نرخ رزرو، لغو، ورود و خروج |
| payments | وضعیت پرداخت شبیه‌سازی‌شده و رویدادهای تکرارپذیر |
| services و reviews | درخواست خدمت و بازخورد پس از اقامت |
| staff | پرونده، وظیفه، بازبینی مستقل، تاریخچه و اعلان |
| procurement | حساب تأمین‌کننده و سفارش خرید هتل |
| frontend/app | مسیرهای Next، رابط فارسی و انگلیسی، فرم و پنل‌ها |
| frontend/public | تصاویر نمونه و [اعتبار منابع](frontend/public/credits.txt) |
| frontend/e2e و loadtests | آزمون مرورگر و سنجش بار |
| /admin/ | ابزار فنی استاندارد Django در محیط محلی؛ رابط محصول فقط در Next.js ارائه می‌شود |
| media | دادهٔ رسانه‌ای محلی؛ در Compose حجم مستقل دارد |
| scripts | تولید مرجع API، نمودار داده و سنجش جداگانهٔ کارایی |
| docs | [مدل داده](docs/schema.svg)، قرارداد API، گردش کار و راهنمای نقش‌ها |
| .github/workflows | آزمون‌های خودکار و تمرین انتشار |

ساختار API در هر اپ به شکل app/api/v1 است. فایل urls مسیر را ثبت می‌کند، serializers ورودی و خروجی را تعریف می‌کند و views درخواست و مجوز را مدیریت می‌کند. برای تغییر ناسازگار، نسخهٔ بعدی را در کنار v1 بسازید و در HotelMain ثبت کنید.

[Swagger محلی](http://127.0.0.1:18080/api/v1/docs/) · [OpenAPI](docs/openapi.yaml) · [نسخه‌بندی](docs/api-versioning.md) · [دسترسی‌ها](docs/workflows.md)

<a id="roles"></a>
## ۳. ورودی‌ها و اجزای رابط

[ورود عمومی مهمان](http://127.0.0.1:13000/login/guest) · [فهرست داخلی کارکنان و تأمین‌کنندگان](http://127.0.0.1:13000/login) · [ثبت‌نام مهمان](http://127.0.0.1:13000/register) · [بازیابی رمز](http://127.0.0.1:13000/reset)

| نقش | ورودی | مقصد |
|---|---|---|
| مهمان | /login/guest | / و /account |
| مدیر سایت | /login/site | /dashboard/site |
| مدیر | /login/manager | /dashboard |
| پذیرش | /login/receptionist | /dashboard/reception |
| سرپرست | /login/supervisor | /dashboard/tasks |
| خانه‌داری | /login/cleaner | /dashboard/tasks |
| خدمات | /login/provider | /dashboard/services |
| تأمین‌کننده | /login/supplier | /dashboard/orders |
| سایر کارکنان | /login/staff | /dashboard/tasks |

درخواست ورود به `POST /api/v1/token/` شامل `username`، `password` و `portal` است. مقدار درگاه همان بخش پایانی مسیر ورود است. نبود این فیلد به معنی ورود مهمان است. سرور پیش از صدور توکن حساب و درگاه را تطبیق می‌دهد. دسترسی هر درخواست نیز جداگانه بررسی می‌شود.

در frontend/app پوشهٔ (hotel) مسیرهای مستقل را تعریف می‌کند. hotel.jsx نشست و رزرو را مدیریت می‌کند. explore.jsx فیلتر و انتخاب اتاق را نشان می‌دهد. stay-actions.jsx خدمات و بازخورد را ارسال می‌کند. desk.jsx منوی مجاز، operations.jsx گزارش و خرید، management.jsx فرم‌های مدیریتی و task-board.jsx گردش وظایف را نمایش می‌دهند. layout.jsx و styles.css قلم محلی، جهت صفحه و نمایش واکنش‌گرا را فراهم می‌کنند.

[راهنمای مهمان](docs/frontend-fa.md) · [راهنمای مدیر](docs/dashboard-fa.md) · [اتصال رابط به API](docs/portal-engineering-fa.md)

### توسعهٔ مستقل رابط

```sh
cd frontend
npm ci
HOTEL_API_ORIGIN=http://127.0.0.1:18080 npm run dev
```

در این حالت نشانی رابط http://localhost:3000 است. اگر پورت‌های Compose اشغال هستند، HOTEL_API_PORT و HOTEL_WEB_PORT را پیش از اجرا تعیین و آدرس آزمون‌ها را هماهنگ کنید.

<a id="test"></a>
## ۴. آزمون و کنترل کیفیت

```sh
docker compose exec -T api python manage.py test
docker compose exec -T api python manage.py makemigrations --dry-run --check
docker compose exec -T api python manage.py spectacular --validate --file /tmp/openapi.yaml
docker compose cp api:/tmp/openapi.yaml /tmp/sarv-schema.yaml
diff -q docs/openapi.yaml /tmp/sarv-schema.yaml
cd frontend
npm ci
PLAYWRIGHT_CHANNEL=chrome npx playwright test
```

آزمون پایگاه داده از دیتابیس تست Django استفاده می‌کند. آزمون مرورگر روی محیط دموی سه‌اتاقه رکورد می‌سازد. برای پوشش نقش‌ها متغیرهای SARV_MANAGER_PASSWORD، SARV_SUPPLIER_PASSWORD، SARV_SUPERVISOR_PASSWORD و SARV_CLEANER_PASSWORD را خصوصی تنظیم کنید. تعداد آزمون‌های ردشده و اجرا‌نشده را هم بررسی کنید.

[آزمون بار Locust](docs/load-testing-fa.md) · [سنجش پایگاه داده](docs/local-compose.md) · [گزارش مراحل](docs/phase-reports.md)

<a id="release"></a>
### آزمون چندمرورگری

از پوشهٔ frontend، پس از تنظیم متغیرهای خصوصی آزمون‌ها اجرا کنید. هر موتور باید روی محیط دمو و به صورت متوالی اجرا شود تا روی یک بازهٔ رزرو رقابت نکند.

```sh
npx playwright install firefox webkit
SARV_BROWSER=firefox npx playwright test
SARV_BROWSER=webkit npx playwright test
```

برای اجرای Firefox در مک با پروفایل مستقل، در صورت نیاز متغیر SARV_TEST_HOME را به مسیر خالی خصوصی تنظیم کنید. WebKit آزمونی جای تأیید Safari بومی را نمی‌گیرد.

## ۵. عملیات و انتشار

**[راهنمای انتشار و بازیابی](docs/release-fa.md)** · [پیکربندی انتشار](compose.release.yaml) · [نمونهٔ متغیرها](deploy/release.env.example)

| جزء | روش استفاده |
|---|---|
| /session | نشست مستقل برگه و تمدید از طریق کوکی HttpOnly |
| /health/ | آمادگی Django و پاسخ پایگاه داده |
| /dashboard/inventory | کاتالوگ، الگوی کلاس تویین، مدل تجهیزات، حداقل اقلام یخچال و موجودی واقعی |
| /dashboard/roles | ساخت نقش و تخصیص مجوزهای عملیاتی |
| /dashboard/performance | وضعیت وظایف، مقایسهٔ ماهانه، قرارداد و پرداخت حقوق |
| /dashboard/services | ایجاد درخواست از طرف مهمان، تخصیص و بستن خدمت |
| /dashboard/orders | مسئول خرید، بودجهٔ مصوب، مبلغ سفارش و تحویل |
| /dashboard/site | پیش‌نمایش مدیر هتل و ویرایش و انتشار توسط مدیر سایت |
| /dashboard/finance | هزینهٔ جانبی مهمان، ابطال و گزارش تفکیکی |
| /dashboard/suppliers | ثبت حساب اختصاصی شرکت |
| deploy/Caddyfile | TLS و تفکیک ترافیک Next و API |
| deploy/monitor.sh | آزمون HTTP و صف و زمان‌بند |
| deploy/backup.sh و deploy/verify-restore.sh | تهیهٔ آرشیو و تمرین بازیابی جداگانه |
| loadtests/rehearse.sh | راه‌اندازی محیط موقت برای آزمون نوشتنی Locust |

برای رزرو همراه کودک، فیلد child_ages باید به تعداد کودکان، سن صحیح ۰ تا ۱۷ داشته باشد. زیر ۶ سال رایگان است. برای ۶ تا ۱۷ سال به ازای هر کودک و هر شب یک‌دهم نرخ اتاق با گرد کردن به پایین تا تومان کامل اضافه می‌شود. مبلغ نهایی در سرور ذخیره می‌شود.


- سرویس db داده‌ها را در hotel-data نگه می‌دارد. مسیر media در hotel-media است. قبل از مهاجرت هر دو را پشتیبان‌گیری و در محیط جداگانه بازیابی کنید.
- پروفایل jobs شامل RabbitMQ و یک زمان‌بند Celery است. بدون این پروفایل اعلان‌های زمان‌بندی‌شده اجرا نمی‌شوند.
- فایل compose.yaml مخصوص توسعه است. برای استقرار از HotelMain.production_settings، دامنه و HTTPS واقعی، SMTP و کلیدهای مستقل استفاده کنید. [ملاحظات امنیتی](docs/security.md)
- برای خطای اتصال ابتدا سلامت db و گزارش api را ببینید. در خطای ورود، نقش حساب و ورودی را تطبیق دهید. اگر اتاق‌های نمونه نیستند، اجرای seed را در پایگاه توسعه بررسی کنید.
- برای تغییر مدل، مهاجرت و آزمون را همراه کد ثبت کنید. تغییر قرارداد باید با فایل OpenAPI و مستند رابط هماهنگ باشد. نسخهٔ قبلی تصویر و وضعیت schema را برای بازگشت نگه دارید.
