"""API JSON de fisioterapeutas y horarios; prefijo montado en config.urls."""

from django.urls import path

from . import api_views


app_name = "api_fisioterapeutas"


urlpatterns = [
    path('', api_views.fisioterapeutas_collection, name='api_fisioterapeutas'),
    path('<int:fisioterapeuta_id>/', api_views.fisioterapeuta_detalle, name='api_fisioterapeuta_detail'),
    path('<int:fisioterapeuta_id>/estado/', api_views.fisioterapeuta_estado, name='api_fisioterapeuta_estado'),
    path('<int:fisioterapeuta_id>/horarios/', api_views.horarios_collection, name='api_fisioterapeutas_horarios'),
    path('<int:fisioterapeuta_id>/horarios/<int:horario_id>/', api_views.horarios_update, name='api_fisioterapeuta_horario_update'),
    path('<int:fisioterapeuta_id>/horarios/<int:horario_id>/estado/', api_views.horario_estado, name='api_fisioterapeuta_horario_estado'),
]
