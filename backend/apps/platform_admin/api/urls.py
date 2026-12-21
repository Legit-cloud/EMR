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
    path(
        "hospitals/<uuid:pk>/sign-ins/",
        views.HospitalSignInsView.as_view(),
        name="platform-sign-ins",
    ),
    path("hospitals/<uuid:pk>/notes/", views.NotesView.as_view(), name="platform-notes"),
    path(
        "hospitals/<uuid:pk>/subscription/",
        views.SubscriptionView.as_view(),
        name="platform-subscription",
    ),
    path("settings/", views.SettingsView.as_view(), name="platform-settings"),
    path("team/<uuid:pk>/access/", views.TeamAccessView.as_view(), name="platform-team-access"),
    path("team/<uuid:pk>/role/", views.TeamRoleView.as_view(), name="platform-team-role"),
    path("tickets/", views.TicketListView.as_view(), name="platform-tickets"),
    path("tickets/<uuid:pk>/", views.TicketDetailView.as_view(), name="platform-ticket"),
    path("tickets/<uuid:pk>/reply/", views.TicketReplyView.as_view(), name="platform-ticket-reply"),
    path("flags/", views.FlagListView.as_view(), name="platform-flags"),
    path("flags/<uuid:pk>/", views.FlagDetailView.as_view(), name="platform-flag"),
    path(
        "flags/<uuid:pk>/hospitals/<uuid:hospital_id>/",
        views.FlagOverrideView.as_view(),
        name="platform-flag-override",
    ),
    path(
        "hospitals/<uuid:pk>/export/",
        views.ExportHospitalView.as_view(),
        name="platform-hospital-export",
    ),
    path("support/tickets/", views.SupportTicketListView.as_view(), name="support-tickets"),
    path(
        "support/tickets/<uuid:pk>/",
        views.SupportTicketDetailView.as_view(),
        name="support-ticket",
    ),
    path(
        "support/tickets/<uuid:pk>/reply/",
        views.SupportTicketReplyView.as_view(),
        name="support-ticket-reply",
    ),
    path("support/info/", views.SupportInfoView.as_view(), name="support-info"),
    path("features/current/", views.CurrentFeaturesView.as_view(), name="features-current"),
    path("regions/", views.RegionsView.as_view(), name="platform-regions"),
    path("countries/", views.CountriesView.as_view(), name="platform-countries"),
    path("plans/", views.PlanListView.as_view(), name="platform-plans"),
    path("plans/<uuid:pk>/", views.PlanDetailView.as_view(), name="platform-plan"),
    path("renewals/", views.RenewalsView.as_view(), name="platform-renewals"),
    path("announcements/", views.AnnouncementListView.as_view(), name="platform-announcements"),
    path(
        "announcements/current/",
        views.CurrentAnnouncementsView.as_view(),
        name="platform-announcements-current",
    ),
    path(
        "announcements/<uuid:pk>/end/",
        views.AnnouncementEndView.as_view(),
        name="platform-announcement-end",
    ),
    path("health/", views.HealthView.as_view(), name="platform-health"),
    path("team/", views.TeamView.as_view(), name="platform-team"),
    path(
        "team/<uuid:pk>/resend-invite/",
        views.ResendTeamInviteView.as_view(),
        name="platform-team-resend",
    ),
    path("activity/", views.ActivityView.as_view(), name="platform-activity"),
]
