from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("users", views.UserViewSet, basename="user")
router.register("role-assignments", views.RoleAssignmentViewSet, basename="role-assignment")
router.register("break-glass/grants", views.BreakGlassGrantViewSet, basename="break-glass-grant")

urlpatterns = [
    path("auth/csrf/", views.CsrfView.as_view(), name="auth-csrf"),
    path("auth/login/", views.LoginView.as_view(), name="auth-login"),
    path("auth/logout/", views.LogoutView.as_view(), name="auth-logout"),
    path("auth/me/", views.MeView.as_view(), name="auth-me"),
    path("auth/sign-ins/", views.SignInsView.as_view(), name="auth-sign-ins"),
    path("auth/change-password/", views.ChangePasswordView.as_view(), name="auth-change-password"),
    path("auth/step-up/", views.StepUpView.as_view(), name="auth-step-up"),
    path(
        "auth/password-reset/",
        views.PasswordResetRequestView.as_view(),
        name="auth-password-reset",
    ),
    path(
        "auth/password-reset/confirm/",
        views.PasswordResetConfirmView.as_view(),
        name="auth-password-reset-confirm",
    ),
    path("break-glass/", views.BreakGlassRequestView.as_view(), name="break-glass-request"),
    path(
        "break-glass/patients/<uuid:patient_id>/",
        views.PatientBreakGlassView.as_view(),
        name="break-glass-patient",
    ),
    *router.urls,
]
