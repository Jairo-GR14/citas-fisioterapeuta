"""API JSON de identidad y cuentas; propiedad del equipo de Juan."""
from django.urls import path
from . import api_views, account_api, recovery_api

urlpatterns = [
    path('auth/recovery/', recovery_api.request_recovery, name='api_request_recovery'),
    path('auth/recovery/confirm/', recovery_api.confirm_recovery, name='api_confirm_recovery'),
    path('contacto-prioritario/', recovery_api.clinic_contact, name='api_clinic_contact'),
    path('auth/register/', account_api.register_patient, name='api_register_patient'),
    path('auth/profile/', account_api.own_profile, name='api_own_profile'),
    path('auth/csrf/', api_views.csrf_token, name='api_csrf'),
    path('auth/login/', api_views.sign_in, name='api_login'),
    path('auth/logout/', api_views.sign_out, name='api_logout'),
    path('auth/me/', api_views.current_user, name='api_me'),
    path('auth/change-password/', api_views.change_password, name='api_change_password'),
    path('usuarios/', api_views.users_collection, name='api_users'),
    path('usuarios/<int:user_id>/', api_views.user_detail, name='api_user_detail'),
    path('usuarios/<int:user_id>/estado/', api_views.user_state, name='api_user_state'),
]
