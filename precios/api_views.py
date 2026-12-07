"""Catálogo JSON de servicios: reutiliza el modelo y formulario de precios."""
import json
import re
from decimal import Decimal

from django.core.exceptions import RequestDataTooBig
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_protect

from usuarios.api_views import identidad, metodo
from .forms import ServicioForm
from .models import Servicio
from .views import es_administrador

EDITABLES = {'nombre', 'descripcion', 'precio_base', 'duracion_minutos'}
ALTA = EDITABLES | {'activo'}
PRECIO = re.compile(r'[0-9]{1,6}(?:\.[0-9]{1,2})?')
DURACION = re.compile(r'[0-9]+')
DUPLICADO = 'Ya existe un servicio con ese nombre.'
MAX_BODY = 16384


def error(code, message, status, fields=None):
    detail = {'code': code, 'message': message}
    if fields:
        detail['fieldErrors'] = fields
    return JsonResponse({'error': detail}, status=status)


def invalid(fields):
    return error('VALIDATION_ERROR', 'Revisa los campos indicados.', 400, fields)


def conflict():
    return error('CONFLICT', DUPLICADO, 409, {'nombre': DUPLICADO})


def not_found():
    return error('NOT_FOUND', 'Servicio no encontrado.', 404)


def reject_constant(value):
    raise ValueError('Constante JSON no válida: ' + value)


def body(request, allowed):
    if request.content_type != 'application/json':
        return None, error('BAD_REQUEST', 'Se requiere JSON válido de tamaño limitado.', 400)
    try:
        raw = request.body
        if len(raw) > MAX_BODY:
            raise ValueError('Cuerpo demasiado grande')
        data = json.loads(raw.decode('utf-8'), parse_constant=reject_constant)
    except (ValueError, RequestDataTooBig, RecursionError):
        return None, error('BAD_REQUEST', 'Se requiere JSON válido de tamaño limitado.', 400)
    if not isinstance(data, dict) or set(data) - allowed:
        return None, error('VALIDATION_ERROR', 'Campos no permitidos.', 400)
    return data, None


def dto(service):
    return {
        'id': str(service.pk),
        'nombre': service.nombre,
        'descripcion': service.descripcion,
        'precioBaseCents': int(service.precio_base * Decimal('100')),
        'duracion_minutos': service.duracion_minutos,
        'activo': service.activo,
    }


def visible(actor):
    qs = Servicio.objects.all()
    return qs if es_administrador(actor) else qs.filter(activo=True)


def lookup(qs, service_id):
    if not 1 <= service_id <= 2**63 - 1:
        return None
    return qs.filter(pk=service_id).first()


def text_valid(value):
    if not isinstance(value, str):
        return False
    try:
        value.encode('utf-8')
    except UnicodeError:
        return False
    return '\x00' not in value


def normalize(data, creating):
    """Valida tipos JSON antes de que ModelForm realice coerciones HTML."""
    result = dict(data)
    errors = {}
    for field in ('nombre', 'descripcion'):
        if field in data:
            if not text_valid(data[field]):
                errors[field] = 'Debe ser texto válido.'
            else:
                result[field] = data[field].strip()
    if creating and 'nombre' not in data:
        errors['nombre'] = 'El nombre es obligatorio.'
    if 'nombre' in result and 'nombre' not in errors:
        if not 1 <= len(result['nombre']) <= 100:
            errors['nombre'] = 'El nombre debe tener de 1 a 100 caracteres.'
    if creating and 'precio_base' not in data:
        errors['precio_base'] = 'El precio es obligatorio.'
    if 'precio_base' in data:
        value = data['precio_base']
        if not isinstance(value, str) or not PRECIO.fullmatch(value):
            errors['precio_base'] = 'Envía una cadena decimal en MXN con hasta dos decimales.'
        elif not Decimal('0.01') <= Decimal(value) <= Decimal('999999.99'):
            errors['precio_base'] = 'El precio debe estar entre 0.01 y 999999.99.'
    if 'duracion_minutos' in data:
        value = data['duracion_minutos']
        if value is None or value == '':
            # No se escribe este campo en PATCH si llega vacío.
            result.pop('duracion_minutos')
        else:
            if isinstance(value, str) and DURACION.fullmatch(value) and len(value) <= 10:
                value = int(value)
            if type(value) is not int or not 15 <= value <= 480:
                errors['duracion_minutos'] = 'La duración debe ser un entero de 15 a 480 minutos.'
            else:
                result['duracion_minutos'] = value
    if 'activo' in data and type(data['activo']) is not bool:
        errors['activo'] = 'El estado debe ser un booleano JSON.'
    return result, errors


def duplicate_name(name, pk=None):
    qs = Servicio.objects.filter(nombre__iexact=name)
    if pk is not None:
        qs = qs.exclude(pk=pk)
    # SQLite no implementa iexact Unicode completo. Comparar también casefold
    # para que la API no admita variantes de mayúsculas con acentos.
    if qs.exists():
        return True
    names = Servicio.objects.all()
    if pk is not None:
        names = names.exclude(pk=pk)
    return any(n.casefold() == name.casefold() for n in names.values_list('nombre', flat=True).iterator())


def form_failure(form):
    errors = {field: str(messages[0]) for field, messages in form.errors.items()}
    if set(errors) == {'nombre'} and (
        DUPLICADO in errors['nombre'] or any(
            e.code == 'unique' for e in form.errors.as_data()['nombre']
        )
    ):
        return conflict()
    return invalid(errors)


@csrf_protect
def collection(request):
    failure = metodo(request, ('GET', 'POST'))
    if failure:
        return failure
    actor, failure = identidad(request, admin=request.method == 'POST')
    if failure:
        return failure
    if request.method == 'GET':
        search = request.GET.get('buscar', '').strip()
        if len(search) > 120 or not text_valid(search):
            return invalid({'buscar': 'La búsqueda debe ser texto de hasta 120 caracteres.'})
        qs = visible(actor)
        services = qs.order_by('nombre', 'pk').iterator()
        if search:
            needle = search.casefold()
            services = (s for s in services if needle in s.nombre.casefold() or needle in s.descripcion.casefold())
        return JsonResponse({'items': [dto(s) for s in services]})

    data, failure = body(request, ALTA)
    if failure:
        return failure
    values, errors = normalize(data, creating=True)
    if errors:
        return invalid(errors)
    values.setdefault('descripcion', '')
    values.setdefault('duracion_minutos', 60)
    values.setdefault('activo', True)
    try:
        with transaction.atomic():
            if duplicate_name(values['nombre']):
                return conflict()
            form = ServicioForm(data=values)
            if not form.is_valid():
                return form_failure(form)
            service = form.save()
    except IntegrityError:
        if duplicate_name(values['nombre']):
            return conflict()
        raise
    return JsonResponse({'item': dto(service)}, status=201)


@csrf_protect
def detail(request, service_id):
    failure = metodo(request, ('GET', 'PATCH'))
    if failure:
        return failure
    actor, failure = identidad(request, admin=request.method == 'PATCH')
    if failure:
        return failure
    if request.method == 'GET':
        service = lookup(visible(actor), service_id)
        return JsonResponse({'item': dto(service)}) if service else not_found()

    data, failure = body(request, EDITABLES)
    if failure:
        return failure
    if not data:
        return error('VALIDATION_ERROR', 'Envía al menos un campo editable.', 400)
    values, errors = normalize(data, creating=False)
    if errors:
        return invalid(errors)
    try:
        with transaction.atomic():
            service = lookup(Servicio.objects.select_for_update(), service_id)
            if service is None:
                return not_found()
            if 'nombre' in values and duplicate_name(values['nombre'], service_id):
                return conflict()
            # El formulario recibe un objeto completo, no un PATCH incompleto.
            merged = {field: getattr(service, field) for field in ALTA}
            merged.update(values)
            form = ServicioForm(data=merged, instance=service)
            if not form.is_valid():
                return form_failure(form)
            updated = form.save(commit=False)
            # Escribir solo los campos enviados y efectivos. No tocar activo.
            changed = set(values) & set(form.changed_data)
            if changed:
                updated.save(update_fields=sorted(changed | {'fecha_actualizacion'}))
            return JsonResponse({'item': dto(updated)})
    except IntegrityError:
        if 'nombre' in values and duplicate_name(values['nombre'], service_id):
            return conflict()
        raise


@csrf_protect
def state(request, service_id):
    failure = metodo(request, ('PATCH',))
    if failure:
        return failure
    _, failure = identidad(request, admin=True)
    if failure:
        return failure
    data, failure = body(request, {'activo'})
    if failure:
        return failure
    if set(data) != {'activo'} or type(data['activo']) is not bool:
        return invalid({'activo': 'Envía exclusivamente un booleano JSON.'})
    with transaction.atomic():
        service = lookup(Servicio.objects.select_for_update(), service_id)
        if service is None:
            return not_found()
        if service.activo != data['activo']:
            service.activo = data['activo']
            service.save(update_fields=['activo', 'fecha_actualizacion'])
        return JsonResponse({'item': dto(service)})
