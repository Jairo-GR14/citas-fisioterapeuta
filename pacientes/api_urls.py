"""API JSON de pacientes; prefijo montado en config.urls como /api/v1/pacientes/."""

from django.urls import path

from . import api_views


app_name = "api_pacientes"


urlpatterns = [
    path('', api_views.pacientes_collection, name='api_pacientes'),
    path('<int:paciente_id>/', api_views.pacientes_detalle, name='api_paciente_detail'),
    path('<int:paciente_id>/estado/', api_views.pacientes_estado, name='api_paciente_estado'),
]
