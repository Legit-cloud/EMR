from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("memberships", views.MembershipViewSet, basename="coverage-membership")
router.register("approvals", views.ApprovalViewSet, basename="coverage-approval")

urlpatterns = router.urls
