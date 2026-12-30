# راهنمای تمرین انتشار، بازیابی و بهره‌برداری

## نقشهٔ انتشار

در compose.release.yaml فقط Caddy پورت میزبان دارد. TLS در آن خاتمه می‌یابد. مسیرهای /api/v1/ و /health/ را به Gunicorn و بقیه را به Next.js می‌فرستد. اتصال /session از Next به API داخلی است. API به سرآیند پروتکل شبکهٔ داخلی اعتماد می‌کند. پورت Gunicorn را عمومی نکنید. سرویس migrate پیش از API اجرا می‌شود. worker و scheduler جدا هستند و فقط یک زمان‌بند باید فعال باشد.

## تمرین روی میزبان محلی تازه

۱. از ریشهٔ مخزن فایل deploy/release.env.example را با دسترسی خصوصی به خارج مخزن کپی کنید. متغیر COMPOSE_PROJECT_NAME را برای همهٔ فرمان‌های همان استقرار ثابت نگه دارید. اگر محیط از قبل داده دارد، از فایل خصوصی و نام پروژهٔ خودش استفاده کنید.

```sh
umask 077
export COMPOSE_ENV_FILES="$(mktemp "$HOME/.sarv-release.XXXXXX")"
export COMPOSE_PROJECT_NAME=sarv-rehearsal
python3 - "$COMPOSE_ENV_FILES" <<'PY'
from pathlib import Path
import secrets, subprocess, sys
data = Path('deploy/release.env.example').read_text()
for key in ('DJANGO_SECRET_KEY', 'HOTEL_DB_PASSWORD', 'BROKER_PASSWORD'):
    data = data.replace(key+'=\n', key+'='+secrets.token_hex(48)+'\n')
tag = subprocess.check_output(['git','rev-parse','--short','HEAD'], text=True).strip()
Path(sys.argv[1]).write_text(data.replace('RELEASE_TAG=\n','RELEASE_TAG='+tag+'\n'))
PY
echo "$COMPOSE_ENV_FILES"
docker compose -f compose.release.yaml config --quiet
docker compose -f compose.release.yaml build api web
docker compose -f compose.release.yaml up --no-build -d
docker compose -f compose.release.yaml ps
docker compose -f compose.release.yaml exec api python manage.py check --deploy
```

۲. برای تمرین، اعتبار گواهی محلی را فقط برای اجرای curl تعیین کنید. نصب گواهی در سیستم لازم نیست. برای دامنهٔ عمومی از گواهی عمومی معتبر استفاده کنید.

```sh
export CHECK_ORIGIN=https://localhost:18443
export CURL_CA_BUNDLE="$(mktemp)"
docker compose -f compose.release.yaml exec -T edge cat /data/caddy/pki/authorities/local/root.crt > "$CURL_CA_BUNDLE"
bash deploy/monitor.sh
```

۳. در محیط آزمایشی خالی می‌توانید با فرمان زیر حساب و اتاق دمو بسازید. این فرمان گذرواژه‌های تازه را چاپ می‌کند. خروجی را به گزارش عمومی اضافه نکنید. این داده‌ها برای نصب واقعی مناسب نیستند.

```sh
docker compose -f compose.release.yaml exec api python manage.py seed_hotel_demo
```

## پایش و پشتیبان‌گیری

پیشنهاد عملیاتی اولیه، اجرای monitor.sh هر دقیقه و هشدار پس از سه شکست متوالی است. خروجی شامل کد پاسخ، زمان، وضعیت عامل صف و زمان‌بند است. با سامانهٔ پایش مقصد برای خطای ۵xx، افزایش صدک ۹۵، صف عقب‌مانده، انقضای گواهی، فضای دیسک و زمان آخرین پشتیبان هشدار تعریف کنید. خروجی حاوی توکن، رمز یا مشخصات مسافر را ذخیره نکنید. این اسکریپت به‌تنهایی اعلان بیرونی نمی‌فرستد.

در بازهٔ بدون تغییر فایل و داده، ابتدا نوشتن‌های جدید را متوقف کنید و اجازه دهید درخواست‌های جاری پایان یابند. اسکریپت دو منبع را متوالی می‌خواند و یک snapshot اتمی مشترک نمی‌سازد. محل خروجی باید خصوصی و رمزنگاری‌شده باشد. اسکریپت به‌تنهایی فایل‌ها را رمزگذاری نمی‌کند.

```sh
export BACKUP_ROOT="$HOME/sarv-private-backups"
snapshot=$(bash deploy/backup.sh)
bash deploy/verify-restore.sh "$snapshot"
```

اسکریپت بازیابی صحت دو فایل را بررسی می‌کند. دیتابیس تصادفی تازه می‌سازد، اطلاعات را برمی‌گرداند و تعداد اتاق و رزرو را می‌خواند. رسانه را در پوشهٔ موقت باز می‌کند. فقط منابع موقتی همین بررسی پاک می‌شوند. نام فایل پشتیبان، تاریخ و شمار رکوردها را با مبدأ مقایسه کنید. فقط پشتیبان مورد اعتماد خودتان را بازگردانی کنید.

پیشنهاد اولیه، نسخهٔ روزانه و قبل از هر مهاجرت، نگهداری ۳۰ نسخهٔ روزانه و ۱۲ نسخهٔ ماهانه، یک کپی رمزنگاری‌شده بیرون میزبان و آزمون بازیابی ماهانه است. کلیدها و دسترسی پشتیبان محدود به مسئول عملیات باشند. نگهداری واقعی باید با نیازهای هتل و محل استقرار تطبیق یابد.

## بازگشت نسخه

نام تصویر قبلی و خروجی showmigrations را پیش از تغییر ذخیره کنید. اگر طرح جدید با نسخهٔ قبلی سازگار است، پس از توقف نوشتن‌ها RELEASE_TAG را در فایل محیط به برچسب قبلی تغییر دهید و سرویس‌های api، web، worker و scheduler را با تصویر موجود بالا بیاورید. اگر مهاجرت ناسازگار است، ابتدا پایگاه و رسانه را در محیط جدا از نسخهٔ سالم بازسازی کنید. پیش از تغییر مسیر ترافیک، وضعیت رزروها و پرداخت‌ها را تطبیق دهید و برنامهٔ بازیابی دادهٔ جدیدتر از snapshot را تعیین کنید. فرمان حذف حجم‌ها در روند انتشار جایی ندارد.

## پیش‌نیازهای محیط واقعی

- SITE_ADDRESS باید نام میزبان بدون طرح و پورت باشد. PUBLIC_WEB_ORIGIN باید مبدأ کامل HTTPS همان میزبان باشد. DNS، درگاه‌های عمومی ۸۰ و ۴۴۳ و سیاست فایروال را روی میزبان مقصد تنظیم کنید. پیش‌فرض ارائه‌شده تنها loopback است.
- برای ارسال ایمیل، رلهٔ واقعی SMTP با TLS، فرستنده و اطلاعات اتصال معتبر لازم است. mail.invalid صرفاً برای تمرین است. دریافت پیام بازیابی را پیش از تحویل بررسی کنید.
- دو گزینهٔ HSTS_SUBDOMAINS و HSTS_PRELOAD در تمرین خاموش‌اند. فعال کردن آن‌ها فقط پس از بررسی پوشش کامل HTTPS دامنه و زیردامنه‌ها و تصمیم مسئول دامنه انجام شود. درخواست ثبت preload خودکار نیست.
- برای نصب واقعی، حساب‌های دمو را وارد نکنید. دسترسی مدیریت را با حساب سازمانی و روش امن تحویل رمز فراهم کنید. پذیرش پرداخت بانکی جزو این پروژه نیست.
- وابستگی‌ها را پیش از هر انتشار با pip-audit و npm audit بررسی کنید. نتایج را با گزارش قبل تطبیق دهید. مشکل حل‌نشده را از بررسی CI مخفی نکنید. پیش از انتشار عمومی، تصویرهای پایه را در رجیستری سازمان اسکن و نسخهٔ انتخاب‌شده را با digest ثبت کنید.
