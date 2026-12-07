from django.urls import path

from . import views

urlpatterns = [
    path("config/", views.AuthConfigView.as_view(), name="auth-config"),
    path("google/", views.GoogleLoginView.as_view(), name="auth-google"),
    path("dev-login/", views.DevLoginView.as_view(), name="auth-dev-login"),
    path("logout/", views.LogoutView.as_view(), name="auth-logout"),
    path("me/", views.MeView.as_view(), name="auth-me"),
]
