from rest_framework.routers import SimpleRouter

from .views import StayReviews

router = SimpleRouter()
router.register("reviews", StayReviews, basename="stay-review")
urlpatterns = []
