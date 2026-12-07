"""Montar en /api/v1/recetas/ previa coordinación del equipo."""
from django.urls import path
from . import api_views

urlpatterns = [
    path('consulta/<int:consulta_id>/', api_views.collection, name='api_recetas_consulta'),
    path('me/', api_views.mine, name='api_recetas_me'),
    path('<int:receta_id>/', api_views.detail, name='api_receta_detail'),
]
