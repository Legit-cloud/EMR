from django.urls import path

from . import views

urlpatterns = [
    path("overview/", views.OverviewView.as_view(), name="platform-overview"),
    path("hospitals/", views.HospitalListView.as_view(), name="platform-hospitals"),
    path("hospitals/<uuid:pk>/", views.HospitalDetailView.as_view(), name="platform-hospital"),
    path(
        "hospitals/<uuid:pk>/switch-off/", views.SwitchOffView.as_view(), name="platform-switch-off"
    ),
    path("hospitals/<uuid:pk>/switch-on/", views.SwitchOnView.as_view(), name="platform-switch-on"),
    path(
        "hospitals/<uuid:pk>/administrators/<uuid:user_id>/resend-invite/",
        views.ResendInviteView.as_view(),
        name="platform-resend-invite",
    ),
    path("hospitals/<uuid:pk>/notes/", views.NotesView.as_view(), name="platform-notes"),
    path("activity/", views.ActivityView.as_view(), name="platform-activity"),
]
