
from django.urls import path

from . import api_views


app_name = "tratamientos_api"


urlpatterns = [
    path(
        "consultas/<int:consulta_id>/tratamientos/",
        api_views.tratamientos_consulta,
        name="tratamientos_consulta",
    ),
    path(
        "tratamientos/<int:tratamiento_id>/",
        api_views.tratamiento_detalle_api,
        name="tratamiento_detalle",
    ),
]
