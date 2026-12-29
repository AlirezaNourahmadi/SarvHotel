from rest_framework.routers import SimpleRouter

from .views import PurchaseOrders

router = SimpleRouter()
router.register("purchase-orders", PurchaseOrders, basename="purchase-order")
urlpatterns = []
