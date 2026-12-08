"""Recuperación de cuenta y contacto público; sin datos clínicos."""
import hashlib
import logging
import re
from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth.forms import PasswordResetForm, SetPasswordForm
from django.contrib.auth.tokens import default_token_generator
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.core.validators import validate_email
from django.db import transaction
from django.http import JsonResponse
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.views.decorators.cache import never_cache

from .api_views import User, PerfilUsuario, body_json, error, metodo
from .account_api import invalid_text

logger = logging.getLogger(__name__)


def active_account(user, profile):
    return (user.is_active and user.has_usable_password()
            and (profile.activo if profile is not None else user.is_superuser))


def accepted():
    return JsonResponse({'ok': True})


@never_cache
def request_recovery(request):
    denied = metodo(request, ('POST',))
    if denied is not None:
        return denied
    if request.user.is_authenticated:
        return error('CONFLICT', 'Cierra sesión antes de recuperar una cuenta.', 409)
    data, denied = body_json(request, {'email'})
    if denied is not None:
        return denied
    email = data.get('email')
    if not isinstance(email, str) or len(email) > 254 or invalid_text(data):
        return error('VALIDATION_ERROR', 'Correo electrónico no válido.', 400)
    form = PasswordResetForm({'email': email.strip()})
    if not form.is_valid():
        return error('VALIDATION_ERROR', 'Correo electrónico no válido.', 400)
    origin = settings.FISIO_RESET_ORIGIN
    if not origin:
        return error('UNAVAILABLE', 'Recuperación por correo no configurada.', 503)
    # Límite local por correo, no sustituye un rate limiter distribuido.
    key = hashlib.sha256(form.cleaned_data['email'].casefold().encode()).hexdigest()
    if not cache.add('fisio:recovery:' + key, True, timeout=60):
        return accepted()
    users = [u for u in form.get_users(form.cleaned_data['email'])
             if active_account(u, getattr(u, 'perfil', None))]
    if len(users) == 1:
        user = users[0]
        fragment = urlencode({'uid': urlsafe_base64_encode(force_bytes(user.pk)),
                              'token': default_token_generator.make_token(user)})
        link = f'{origin}/restablecer-contrasena#{fragment}'
        try:
            send_mail('Restablecer contraseña - Fisio-Citas',
                      f'Si solicitaste recuperar tu cuenta, abre este enlace:\n\n{link}\n\n'
                      'Caduca en 30 minutos. Si no lo solicitaste, ignora este correo.',
                      settings.DEFAULT_FROM_EMAIL, [user.email])
        except Exception:
            # No se registra el destinatario, el enlace ni el cuerpo del correo.
            logger.error('No se pudo entregar un correo de recuperación.')
    return accepted()


@never_cache
def confirm_recovery(request):
    denied = metodo(request, ('POST',))
    if denied is not None:
        return denied
    if request.user.is_authenticated:
        return error('CONFLICT', 'Cierra sesión antes de recuperar una cuenta.', 409)
    data, denied = body_json(request, {'uid', 'token', 'new_password', 'confirm'})
    if denied is not None:
        return denied
    if not settings.FISIO_RESET_ORIGIN:
        return error('UNAVAILABLE', 'Recuperación por correo no configurada.', 503)
    if set(data) != {'uid', 'token', 'new_password', 'confirm'} or any(
        not isinstance(v, str) or not v or len(v) > 256 for v in data.values()
    ) or invalid_text(data):
        return error('VALIDATION_ERROR', 'Datos de recuperación no válidos.', 400)
    invalid = lambda: error('VALIDATION_ERROR', 'Enlace inválido o caducado. Solicita uno nuevo.', 400)
    try:
        pk = urlsafe_base64_decode(data['uid']).decode('ascii')
        if not re.fullmatch(r'[1-9][0-9]{0,18}', pk) or int(pk) > 9223372036854775807:
            return invalid()
    except (ValueError, UnicodeError, OverflowError):
        return invalid()
    with transaction.atomic():
        user = User.objects.select_for_update().filter(pk=pk).first()
        if user is None:
            return invalid()
        profile = PerfilUsuario.objects.select_for_update().filter(usuario=user).first()
        if not active_account(user, profile) or not default_token_generator.check_token(user, data['token']):
            return invalid()
        form = SetPasswordForm(user, {'new_password1': data['new_password'], 'new_password2': data['confirm']})
        if not form.is_valid():
            return error('VALIDATION_ERROR', 'Las contraseñas deben coincidir y cumplir los requisitos de seguridad.', 400)
        form.save()
    return accepted()


@never_cache
def clinic_contact(request):
    denied = metodo(request, ('GET',))
    if denied is not None:
        return denied
    phone = settings.FISIO_CLINIC_PHONE.strip()
    email = settings.FISIO_CLINIC_EMAIL.strip()
    if not re.fullmatch(r'\+?[0-9]{7,15}', phone):
        phone = ''
    try:
        if len(email) > 254 or not email or invalid_text({'email': email}):
            raise ValidationError('Correo inválido')
        validate_email(email)
    except ValidationError:
        email = ''
    return JsonResponse({'phone': phone, 'email': email})
