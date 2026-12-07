from rest_framework.routers import DefaultRouter

from .views import BrewSessionViewSet, TeaViewSet

router = DefaultRouter()
router.register("teas", TeaViewSet, basename="tea")
router.register("sessions", BrewSessionViewSet, basename="session")

urlpatterns = router.urls
