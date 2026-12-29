from rest_framework.routers import SimpleRouter

from .views import StayServices

router = SimpleRouter()
router.register("stay-services", StayServices, basename="stay-service")
urlpatterns = []
