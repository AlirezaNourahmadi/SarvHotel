from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import Notices, StaffDirectory, Tasks, task_roster

router = SimpleRouter()
router.register("management/staff", StaffDirectory, basename="manage-staff")
router.register("notices", Notices, basename="notice")
router.register("tasks", Tasks, basename="work-task")
urlpatterns = [
    path("task-roster/", task_roster),
]
from .team import Roles,Contracts,Payments,Report
for route,view in [("roles",Roles),("contracts",Contracts),("payments",Payments),("performance",Report)]:
    router.register("management/"+route,view,basename="team-"+route)
