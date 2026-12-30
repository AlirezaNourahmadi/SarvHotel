from django.urls import path
from rest_framework.routers import SimpleRouter

from .site import Draft, Versions, SiteSettings, Publish, Upload, site_photo
from .views import dashboard, dashboard_records

router = SimpleRouter()

urlpatterns = [
    path("site/draft/", Draft.as_view()),
    path("site/versions/", Versions.as_view()),
    path("site/", SiteSettings.as_view()),
    path("site/publish/", Publish.as_view()),
    path("site/images/", Upload.as_view()),
    path("site/images/<int:pk>/", site_photo),
    path("management/dashboard/", dashboard),
    path("management/dashboard/records/", dashboard_records),
]
