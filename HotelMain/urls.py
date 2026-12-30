"""Hotel application traffic uses the versioned API. Admin is a local maintenance tool."""
from django.contrib import admin
from django.urls import include, path

from .health import readiness

urlpatterns = [
    path("health/", readiness),
    path("api/v1/", include("HotelMain.api.v1.urls")),
    path("admin/", admin.site.urls),
]
