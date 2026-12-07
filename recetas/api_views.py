"""API clínica de Recetas; no altera los flujos HTML ni otros módulos."""
import json
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.exceptions import RequestDataTooBig
from django.db import OperationalError, connection, transaction
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect

from citas.models import Cita
from consultas.models import Consulta
from usuarios.api_views import identidad, metodo
from usuarios.models import PerfilUsuario
from .forms import RecetaForm
from .models import Receta

FIELDS = ('indicaciones', 'ejercicios', 'repeticiones', 'frecuencia',
          'duracion', 'recomendaciones', 'restricciones')
VERSION = 'fecha_actualizacion'
FISIO = PerfilUsuario.Rol.FISIOTERAPEUTA
PATIENT = PerfilUsuario.Rol.PACIENTE
MAX_BODY = 16384


def error(code, message, status, fields=None):
    detail = {'code': code, 'message': message}
    if fields:
        detail['fieldErrors'] = fields
    return JsonResponse({'error': detail}, status=status)


def invalid(fields):
    return error('VALIDATION_ERROR', 'Revisa los campos indicados.', 400, fields)


def missing():
    return error('NOT_FOUND', 'Recurso clínico no encontrado.', 404)


def forbidden():
    return error('FORBIDDEN', 'No tienes acceso a esta operación clínica.', 403)


def conflict(message):
    return error('CONFLICT', message, 409)


def role(user):
    profile = getattr(user, 'perfil', None)
    if (not user.is_active or user.is_superuser or profile is None
            or not profile.activo):
        return None
    return profile.rol


def actor(request, roles):
    user, failure = identidad(request)
    if failure:
        return None, failure
    if role(user) not in roles:
        return None, forbidden()
    return user, None


def scope(user, prefix=''):
    field = 'fisioterapeuta' if role(user) == FISIO else 'paciente'
    return {prefix + 'cita__' + field + '__usuario_id': user.perfil.pk}


def valid_id(value):
    return 1 <= value <= 2**63 - 1


def dto(recipe, appointment_id):
    return {
        'id': str(recipe.pk),
        'consultaId': str(recipe.consulta_id),
        'appointmentId': str(appointment_id),
        **{field: getattr(recipe, field) for field in FIELDS},
        'fecha_creacion': recipe.fecha_creacion.isoformat(),
        VERSION: recipe.fecha_actualizacion.isoformat(),
    }


def reject_constant(value):
    raise ValueError('JSON no válido')


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError('Clave JSON repetida')
        result[key] = value
    return result


def text_valid(value):
    if not isinstance(value, str) or '\x00' in value:
        return False
    try:
        value.encode('utf-8')
    except UnicodeError:
        return False
    return True


def parse(request, editing):
    if request.content_type != 'application/json':
        return None, error('BAD_REQUEST', 'Se requiere JSON.', 400)
    try:
        raw = request.body
        if len(raw) > MAX_BODY:
            raise ValueError('Cuerpo demasiado grande')
        data = json.loads(raw.decode('utf-8'), parse_constant=reject_constant,
                          object_pairs_hook=unique_keys)
    except (ValueError, RequestDataTooBig, RecursionError):
        return None, error('BAD_REQUEST', 'Se requiere JSON válido de tamaño limitado.', 400)
    allowed = set(FIELDS) | ({VERSION} if editing else set())
    if not isinstance(data, dict) or set(data) - allowed:
        return None, error('VALIDATION_ERROR', 'Campos no permitidos.', 400)
    errors = {field: 'Debe ser texto válido.' for field, value in data.items()
              if not text_valid(value)}
    if editing:
        if not data.get(VERSION) or (isinstance(data.get(VERSION), str)
                                    and len(data[VERSION]) > 80):
            errors[VERSION] = 'Envía el token de versión recibido.'
        if not set(data).intersection(FIELDS):
            errors['__all__'] = 'No hay campos para editar.'
    if errors:
        return None, invalid(errors)
    return data, None


def form_error(form):
    return invalid({key: str(messages[0]) for key, messages in form.errors.items()})


def recipes(user):
    return Receta.objects.filter(**scope(user, 'consulta__')).select_related('consulta')


def lock_consultation(user, consulta_id):
    """Llamar solo dentro de atomic. Orden de bloqueo: Cita, Consulta, Receta.

    No bloquear JOINs implícitamente. Revalidar identidad, propiedad y estado.
    """
    fresh = get_user_model().objects.filter(pk=user.pk).first()
    if fresh is None or role(fresh) != FISIO:
        return None, None, forbidden()
    reference = Consulta.objects.filter(pk=consulta_id, **scope(fresh)).values_list(
        'cita_id', flat=True).first()
    if reference is None:
        return None, None, missing()
    cita = Cita.objects.select_for_update().filter(pk=reference).first()
    if cita is None or cita.fisioterapeuta.usuario_id != fresh.perfil.pk:
        return None, None, missing()
    consulta = Consulta.objects.select_for_update().filter(pk=consulta_id, cita_id=cita.pk).first()
    if consulta is None:
        return None, None, missing()
    if cita.estado != Cita.Estado.EN_PROCESO or consulta.fecha_finalizacion is not None:
        return None, None, conflict('Solo se pueden modificar recetas de consultas en proceso.')
    return cita, consulta, None


def busy(exc):
    # SQLite no dispone de SELECT FOR UPDATE. Una colisión de escritura puede
    # producir SQLITE_BUSY/SQLITE_LOCKED en vez de esperar por la fila.
    if connection.vendor == 'sqlite' and ('locked' in str(exc).lower() or 'busy' in str(exc).lower()):
        return conflict('Escritura concurrente. Vuelve a consultar antes de reintentar.')
    raise exc


@never_cache
@csrf_protect
def collection(request, consulta_id):
    failure = metodo(request, ('GET', 'POST'))
    if failure:
        return failure
    user, failure = actor(request, (FISIO,))
    if failure:
        return failure
    if not valid_id(consulta_id):
        return missing()
    if request.method == 'GET':
        consulta = Consulta.objects.filter(pk=consulta_id, **scope(user)).first()
        if consulta is None:
            return missing()
        rows = recipes(user).filter(consulta_id=consulta.pk).order_by('-pk')
        return JsonResponse({'items': [dto(row, row.consulta.cita_id) for row in rows]})
    data, failure = parse(request, editing=False)
    if failure:
        return failure
    try:
        with transaction.atomic():
            cita, consulta, failure = lock_consultation(user, consulta_id)
            if failure:
                return failure
            form = RecetaForm(data=data)
            if not form.is_valid():
                return form_error(form)
            recipe = form.save(commit=False)
            recipe.consulta = consulta
            recipe.save()
            return JsonResponse({'item': dto(recipe, cita.pk)}, status=201)
    except OperationalError as exc:
        return busy(exc)


@never_cache
@csrf_protect
def detail(request, receta_id):
    failure = metodo(request, ('GET', 'PATCH'))
    if failure:
        return failure
    allowed = (FISIO, PATIENT) if request.method == 'GET' else (FISIO,)
    user, failure = actor(request, allowed)
    if failure:
        return failure
    if not valid_id(receta_id):
        return missing()
    if request.method == 'GET':
        recipe = recipes(user).filter(pk=receta_id).first()
        if recipe is None:
            return missing()
        return JsonResponse({'item': dto(recipe, recipe.consulta.cita_id)})
    data, failure = parse(request, editing=True)
    if failure:
        return failure
    try:
        with transaction.atomic():
            consulta_id = recipes(user).filter(pk=receta_id).values_list('consulta_id', flat=True).first()
            if consulta_id is None:
                return missing()
            cita, consulta, failure = lock_consultation(user, consulta_id)
            if failure:
                return failure
            recipe = Receta.objects.select_for_update().filter(pk=receta_id, consulta_id=consulta.pk).first()
            if recipe is None:
                return missing()
            old_version = recipe.fecha_actualizacion
            if data[VERSION] != old_version.isoformat():
                return conflict('La receta cambió. Vuelve a consultarla antes de editar.')
            changes = {field: data[field] for field in FIELDS if field in data}
            merged = {field: changes.get(field, getattr(recipe, field)) for field in FIELDS}
            form = RecetaForm(data=merged, instance=recipe)
            if not form.is_valid():
                return form_error(form)
            # CAS adicional: solo se escriben campos enviados y la nueva versión.
            # La versión aumenta incluso si dos operaciones comparten reloj.
            new_version = max(timezone.now(), old_version + timedelta(microseconds=1))
            values = {field: form.cleaned_data[field] for field in changes}
            updated = Receta.objects.filter(
                pk=recipe.pk, consulta_id=consulta.pk, fecha_actualizacion=old_version,
                consulta__fecha_finalizacion__isnull=True,
                consulta__cita__estado=Cita.Estado.EN_PROCESO,
            ).update(**values, fecha_actualizacion=new_version)
            if updated != 1:
                return conflict('La receta o su consulta cambiaron. Vuelve a consultar.')
            recipe.refresh_from_db()
            return JsonResponse({'item': dto(recipe, cita.pk)})
    except OperationalError as exc:
        return busy(exc)


@never_cache
@csrf_protect
def mine(request):
    failure = metodo(request, ('GET',))
    if failure:
        return failure
    user, failure = actor(request, (PATIENT,))
    if failure:
        return failure
    rows = recipes(user).order_by('-fecha_creacion', '-pk')
    return JsonResponse({'items': [dto(row, row.consulta.cita_id) for row in rows]})
