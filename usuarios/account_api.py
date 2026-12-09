"""Cuentas propias en JSON. No modifica las rutas administrativas existentes."""
import re

from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.utils import timezone
from django.utils.dateparse import parse_date
from django.views.decorators.cache import never_cache

from pacientes.models import Paciente
from .api_views import (User, PerfilUsuario, body_json, dto, error, identidad,
                        metodo, validar_campos)

from .patient_profile import PATIENT_FIELDS, own_patient, patient_data, validate_patient_data, save_patient_data

FIELDS = {'first_name', 'last_name', 'email', 'telefono'}
INVALID_TEXT = re.compile(r'[\x00-\x1f\x7f\ud800-\udfff]')


def invalid_text(data):
    return any(isinstance(v, str) and INVALID_TEXT.search(v) for v in data.values())


@never_cache
def register_patient(request):
    denied = metodo(request, ('POST',))
    if denied is not None:
        return denied
    if request.user.is_authenticated:
        return error('CONFLICT', 'Cierra la sesión antes de crear una cuenta.', 409)
    data, denied = body_json(request, FIELDS | {'username', 'password', 'password2', 'fecha_nacimiento'})
    if denied is not None:
        return denied
    if invalid_text(data):
        return error('VALIDATION_ERROR', 'Texto no válido.', 400)
    if not isinstance(data.get('password2'), str) or data.get('password') != data['password2']:
        return error('VALIDATION_ERROR', 'Las contraseñas no coinciden.', 400)
    values, problem = validar_campos({**data, 'rol': 'PACIENTE'})
    if problem or not values['telefono']:
        return error('VALIDATION_ERROR', problem or 'El teléfono es obligatorio.', 400)
    raw = data.get('fecha_nacimiento', '')
    try:
        birth = parse_date(raw) if isinstance(raw, str) and raw else None
    except ValueError:
        birth = None
    if not isinstance(raw, str) or (raw and (birth is None or birth > timezone.localdate())):
        return error('VALIDATION_ERROR', 'Fecha de nacimiento no válida.', 400)
    try:
        with transaction.atomic():
            user = User.objects.create_user(**{k: values[k] for k in ('username', 'first_name', 'last_name', 'email', 'password')})
            profile = PerfilUsuario.objects.create(usuario=user, rol=PerfilUsuario.Rol.PACIENTE, telefono=values['telefono'])
            Paciente.objects.create(usuario=profile, fecha_nacimiento=birth)
    except IntegrityError:
        return error('CONFLICT', 'No se pudo crear la cuenta.', 409)
    return JsonResponse({'ok': True}, status=201)


def own_dto(user):
    result = dto(user)
    result['patientDetails'] = patient_data(own_patient(user, getattr(user, 'perfil', None)))
    return result


@never_cache
def own_profile(request):
    denied = metodo(request, ('GET', 'PATCH'))
    if denied is not None:
        return denied
    user, denied = identidad(request)
    if denied is not None:
        return denied
    if request.GET:
        return error('VALIDATION_ERROR', 'No se permiten filtros.', 400)
    if request.method == 'GET':
        return JsonResponse({'user': own_dto(user)})
    data, denied = body_json(request, FIELDS | PATIENT_FIELDS | {'current_password'})
    if denied is not None:
        return denied
    if invalid_text(data):
        return error('VALIDATION_ERROR', 'Texto no válido.', 400)
    if not (FIELDS | PATIENT_FIELDS).intersection(data):
        return error('VALIDATION_ERROR', 'No hay campos para editar.', 400)
    with transaction.atomic():
        user = User.objects.select_for_update().get(pk=user.pk)
        profile = PerfilUsuario.objects.select_for_update().filter(usuario=user).first()
        if not user.is_active or (profile is None and not user.is_superuser) or (profile and not profile.activo):
            return error('FORBIDDEN', 'Cuenta no disponible.', 403)
        patient = own_patient(user, profile, lock=True)
        if PATIENT_FIELDS.intersection(data) and patient is None:
            return error('FORBIDDEN', 'Solo el paciente activo puede editar sus datos personales adicionales.', 403)
        try:
            patient_values = validate_patient_data(data)
        except ValidationError as exc:
            return error('VALIDATION_ERROR', exc.messages[0], 400)
        values, problem = validar_campos(data, existente=user)
        if problem:
            return error('VALIDATION_ERROR', problem, 400)
        if 'email' in values and values['email'] != user.email:
            password = data.get('current_password')
            if not isinstance(password, str) or len(password) > 256 or not user.check_password(password):
                return error('VALIDATION_ERROR', 'Confirma tu contraseña actual para cambiar el correo.', 400)
        if profile is None and values.get('telefono'):
            return error('VALIDATION_ERROR', 'Esta cuenta no tiene perfil telefónico.', 400)
        updates = [k for k in ('first_name', 'last_name', 'email') if k in values]
        for key in updates:
            setattr(user, key, values[key])
        if updates:
            user.save(update_fields=updates)
        if profile is not None and 'telefono' in values:
            profile.telefono = values['telefono']
            profile.save(update_fields=['telefono', 'fecha_actualizacion'])
        save_patient_data(patient, patient_values)
    return JsonResponse({'user': own_dto(user)})
