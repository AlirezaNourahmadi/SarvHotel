import os
import secrets

os.environ.setdefault("DJANGO_SECRET_KEY", secrets.token_urlsafe(50))
from HotelMain.settings import *
DATABASES = {"default": {"ENGINE":"django.db.backends.sqlite3","NAME":":memory:"}}
