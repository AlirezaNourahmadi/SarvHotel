from rest_framework.routers import SimpleRouter

from .views import PurchaseOrders, Suppliers

router = SimpleRouter()
router.register("management/suppliers", Suppliers, basename="manage-supplier")
router.register("purchase-orders", PurchaseOrders, basename="purchase-order")
urlpatterns = []
