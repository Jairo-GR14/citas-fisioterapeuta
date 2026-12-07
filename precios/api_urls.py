"""Montar bajo /api/v1/servicios/ previa coordinación del equipo."""
from django.urls import path
from . import api_views

urlpatterns = [
    path('', api_views.collection, name='api_services'),
    path('<int:service_id>/', api_views.detail, name='api_service_detail'),
    path('<int:service_id>/estado/', api_views.state, name='api_service_state'),
]
