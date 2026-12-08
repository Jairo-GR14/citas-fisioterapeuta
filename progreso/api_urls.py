
from django.urls import path

from . import api_views
from .historial_api import historial_paciente


app_name = "progreso_api"


urlpatterns = [
    path(
        "consultas/<int:consulta_id>/progreso/",
        api_views.progreso_consulta,
        name="progreso_consulta",
    ),
    path(
        "pacientes/me/seguimiento/",
        historial_paciente,
        name="historial_paciente",
    ),
]
