"""Deployment settings require an explicitly configured origin and mail relay."""
from .settings import *

DEBUG=False
ALLOWED_HOSTS=os.environ["DJANGO_ALLOWED_HOSTS"].split(",")
CSRF_TRUSTED_ORIGINS=os.environ["PUBLIC_WEB_ORIGIN"].split(",")
SESSION_COOKIE_SECURE=True
CSRF_COOKIE_SECURE=True
SECURE_SSL_REDIRECT=True
SECURE_HSTS_SECONDS=31536000
SECURE_CONTENT_TYPE_NOSNIFF=True
SECURE_REFERRER_POLICY="same-origin"
EMAIL_BACKEND="django.core.mail.backends.smtp.EmailBackend"
EMAIL_HOST=os.environ["EMAIL_HOST"]
EMAIL_PORT=int(os.environ.get("EMAIL_PORT","587"))
EMAIL_USE_TLS=True
EMAIL_HOST_USER=os.environ.get("EMAIL_HOST_USER","")
EMAIL_HOST_PASSWORD=os.environ.get("EMAIL_HOST_PASSWORD","")
DEFAULT_FROM_EMAIL=os.environ["DEFAULT_FROM_EMAIL"]

# Only the internal app network can reach Gunicorn. Caddy replaces this header.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SESSION_COOKIE_HTTPONLY = True
CSRF_COOKIE_SAMESITE = "Strict"
DATA_UPLOAD_MAX_MEMORY_SIZE = 6 * 1024 * 1024
SECURE_HSTS_INCLUDE_SUBDOMAINS = os.environ.get("HSTS_SUBDOMAINS") == "1"
SECURE_HSTS_PRELOAD = SECURE_HSTS_INCLUDE_SUBDOMAINS and os.environ.get("HSTS_PRELOAD") == "1"
