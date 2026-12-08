"""Calificaciones de citas propias finalizadas; creación única y sin edición."""
import re

from django.http import JsonResponse
from django.views.decorators.cache import never_cache

from citas.api_views import body_json, error, identidad, metodo, rol_de_usuario
from citas.models import Cita
from .models import Calificacion


def _context(request, methods):
    denied = metodo(request, methods)
    if denied is not None:
        return None, None, denied
    user, denied = identidad(request)
    if denied is not None:
        return None, None, denied
    if rol_de_usuario(user) != 'PACIENTE':
        return None, None, error('FORBIDDEN', 'Acceso exclusivo del paciente.', 403)
    patient = getattr(getattr(user, 'perfil', None), 'paciente', None)
    if patient is None or not patient.activo:
        return None, None, error('FORBIDDEN', 'Paciente no disponible.', 403)
    if request.GET:
        return None, None, error('VALIDATION_ERROR', 'No se admiten filtros externos.', 400)
    return user, Cita.objects.filter(paciente=patient), None


def _rating(row):
    return dict(id=str(row.pk), puntuacion=row.puntuacion, comentario=row.comentario)


def _response(user, status=200, **data):
    return JsonResponse(dict(mode='api', userId=str(user.pk), role='PACIENTE', **data), status=status)


@never_cache
def propias(request):
    user, qs, denied = _context(request, ('GET',))
    if denied is not None:
        return denied
    rows = qs.filter(estado=Cita.Estado.FINALIZADA).select_related('servicio', 'calificacion').order_by('-fecha', '-hora', '-pk')
    return _response(user, items=[dict(appointmentId=str(row.pk), serviceName=row.servicio.nombre,
                                       fecha=row.fecha.isoformat(), calificacion=_rating(row.calificacion)
                                       if hasattr(row, 'calificacion') else None) for row in rows])


@never_cache
def registrar(request, cita_id):
    user, qs, denied = _context(request, ('POST',))
    if denied is not None:
        return denied
    cita = qs.filter(pk=cita_id).first()
    if cita is None:
        return error('NOT_FOUND', 'Cita no encontrada.', 404)
    if cita.estado != Cita.Estado.FINALIZADA:
        return error('CONFLICT', 'Solo se pueden calificar citas finalizadas.', 409)
    data, denied = body_json(request, {'puntuacion', 'comentario'})
    if denied is not None:
        return denied
    score, comment = data.get('puntuacion'), data.get('comentario', '')
    if type(score) is not int or not 1 <= score <= 5:
        return error('VALIDATION_ERROR', 'La puntuación debe ser un entero de 1 a 5.', 400)
    if not isinstance(comment, str) or len(comment.strip()) > 500 or re.search(r'[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff]', comment):
        return error('VALIDATION_ERROR', 'El comentario debe contener hasta 500 caracteres válidos.', 400)
    # OneToOne + get_or_create preservan la unicidad incluso ante dos solicitudes.
    row, created = Calificacion.objects.get_or_create(cita=cita, defaults={'puntuacion': score, 'comentario': comment.strip()})
    if not created:
        return error('CONFLICT', 'Esta cita ya tiene una calificación.', 409)
    return _response(user, status=201, item=dict(appointmentId=str(cita.pk), **_rating(row)))
