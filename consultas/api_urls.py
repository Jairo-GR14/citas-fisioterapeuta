"""API JSON de consultas clínicas.

Prefijo previsto: ``/api/v1/consultas/``.

Montaje pendiente de coordinación: ``config/urls.py`` es territorio de otro
integrante y no se modificó en este parche. Para publicar estas rutas hace
falta que el Orquestador Backend autorice agregar:

    path('api/v1/consultas/', include('consultas.api_urls')),

Mientras no exista ese montaje, las rutas no están disponibles en la
aplicación; ``consultas/test_api.py`` las prueba con un URLconf local.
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
