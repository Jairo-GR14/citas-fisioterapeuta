"""API JSON de citas; prefijo montado en config.urls como /api/v1/citas/."""

from django.urls import path

from . import api_views


app_name = "api_citas"


urlpatterns = [
    path('', api_views.citas_collection, name='api_citas'),
    path('calendario/', api_views.citas_calendario, name='api_citas_calendario'),
    path('disponibilidad/', api_views.citas_disponibilidad, name='api_citas_disponibilidad'),
    path('opciones/', api_views.citas_opciones, name='api_citas_opciones'),
    path('<int:cita_id>/', api_views.cita_detalle, name='api_cita_detail'),
    path('<int:cita_id>/estado/', api_views.cita_estado, name='api_cita_estado'),
]
