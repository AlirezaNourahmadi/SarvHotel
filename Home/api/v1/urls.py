from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import dashboard, dashboard_records

router = SimpleRouter()

urlpatterns = [
    path("management/dashboard/", dashboard),
    path("management/dashboard/records/", dashboard_records),
]
