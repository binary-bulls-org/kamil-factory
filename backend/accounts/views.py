from django.conf import settings
from django.contrib.auth import login, logout
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .google import GoogleAuthError, verify_credential
from .serializers import DevLoginSerializer, GoogleLoginSerializer, UserSerializer
from .services import user_for_dev_login, user_from_google


@method_decorator(ensure_csrf_cookie, name="dispatch")
class AuthConfigView(APIView):
    """Public bootstrap data: how the client may sign in, and who is signed in.

    Also guarantees the CSRF cookie is set before the first POST.
    """

    permission_classes = [AllowAny]

    def get(self, request):
        user = request.user if request.user.is_authenticated else None
        return Response(
            {
                "google_client_id": settings.GOOGLE_CLIENT_ID,
                "dev_login_enabled": settings.DEV_LOGIN_ENABLED,
                "no_login": settings.DEV_NO_LOGIN,
                "user": UserSerializer(user).data if user else None,
            }
        )


@method_decorator(csrf_protect, name="dispatch")
class GoogleLoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = GoogleLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            identity = verify_credential(serializer.validated_data["credential"])
        except GoogleAuthError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_401_UNAUTHORIZED)

        user = user_from_google(identity)
        login(request, user, backend="django.contrib.auth.backends.ModelBackend")
        return Response(UserSerializer(user).data)


@method_decorator(csrf_protect, name="dispatch")
class DevLoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        if not settings.DEV_LOGIN_ENABLED:
            return Response(status=status.HTTP_404_NOT_FOUND)
        serializer = DevLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = user_for_dev_login(**serializer.validated_data)
        login(request, user, backend="django.contrib.auth.backends.ModelBackend")
        return Response(UserSerializer(user).data)


@method_decorator(csrf_protect, name="dispatch")
class LogoutView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    def get(self, request):
        return Response(UserSerializer(request.user).data)
