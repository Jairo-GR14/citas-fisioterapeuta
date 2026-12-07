"""API JSON de consultas clínicas.

Montada en ``config/urls.py`` con el prefijo ``/api/v1/consultas/``:

    path('api/v1/consultas/', include('consultas.api_urls')),
"""

from django.urls import path

from . import api_views


app_name = "api_consultas"


urlpatterns = [
    path(
        '',
        api_views.consultas_collection,
        name='api_consultas',
    ),
    path(
        '<int:consulta_id>/',
        api_views.consulta_detalle,
        name='api_consulta_detail',
    ),
    path(
        '<int:consulta_id>/valoracion/',
        api_views.consulta_valoracion,
        name='api_consulta_valoracion',
    ),
    path(
        '<int:consulta_id>/finalizar/',
        api_views.consulta_finalizar,
        name='api_consulta_finalizar',
    ),
]
