from django.urls import path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.routers import DefaultRouter

from accounts.api.v1 import urls as accounts
from bookings.api.v1 import urls as bookings
from Home.api.v1 import urls as home
from payments.api.v1 import urls as payments
from procurement.api.v1 import urls as procurement
from reviews.api.v1 import urls as reviews
from rooms.api.v1 import urls as rooms
from services.api.v1 import urls as services
from staff.api.v1 import urls as staff

# One API root keeps DRF's named routes and format suffixes across apps.
apps = (
    rooms,
    staff,
    accounts,
    bookings,
    services,
    reviews,
    procurement,
    payments,
    home,
)
router = DefaultRouter()
for app in apps:
    router.registry.extend(app.router.registry)

urlpatterns = (
    router.urls
    + [route for app in apps for route in app.urlpatterns]
    + [
        path("schema/", SpectacularAPIView.as_view(), name="schema"),
        path(
            "docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="api-docs"
        ),
    ]
)
