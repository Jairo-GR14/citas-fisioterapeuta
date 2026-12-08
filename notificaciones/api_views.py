"""Notificaciones persistidas, limitadas al perfil de la sesión."""
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache

from citas.api_views import body_json, error, identidad, metodo, rol_de_usuario
from usuarios.models import PerfilUsuario
from .models import Notificacion


def _context(request, methods):
    denied = metodo(request, methods)
    if denied is not None:
        return None, None, denied
    user, denied = identidad(request)
    if denied is not None:
        return None, None, denied
    role = rol_de_usuario(user)
    profile = getattr(user, 'perfil', None)
    if role not in PerfilUsuario.Rol.values:
        return None, None, error('FORBIDDEN', 'Se requiere un perfil activo.', 403)
    if request.GET:
        return None, None, error('VALIDATION_ERROR', 'No se admiten filtros externos.', 400)
    if profile is None:
        # A superuser without a profile has no notification owner. Do not
        # create a profile on read or expose any other user's notifications.
        if not user.is_superuser:
            return None, None, error('FORBIDDEN', 'Se requiere un perfil activo.', 403)
        return user, Notificacion.objects.none(), None
    return user, Notificacion.objects.filter(usuario=profile), None


def _dto(row):
    return dict(id=str(row.pk), tipo=row.tipo, titulo=row.titulo, mensaje=row.mensaje,
                leida=row.leida, fecha_creacion=row.fecha_creacion.isoformat(),
                fecha_lectura=row.fecha_lectura.isoformat() if row.fecha_lectura else None)


def _response(user, qs, **data):
    return JsonResponse(dict(mode='api', userId=str(user.pk), role=rol_de_usuario(user),
                             unreadCount=qs.filter(leida=False).count(), **data))


@never_cache
def lista(request):
    user, qs, denied = _context(request, ('GET',))
    if denied is not None:
        return denied
    return _response(user, qs, items=[_dto(row) for row in qs.order_by('-fecha_creacion', '-pk')[:100]])


@never_cache
def leer(request, notificacion_id):
    user, qs, denied = _context(request, ('POST',))
    if denied is not None:
        return denied
    _, denied = body_json(request, set())
    if denied is not None:
        return denied
    own = qs.filter(pk=notificacion_id)
    if not own.exists():
        return error('NOT_FOUND', 'Notificación no encontrada.', 404)
    own.filter(leida=False).update(leida=True, fecha_lectura=timezone.now())
    row = own.first()
    if row is None:
        return error('NOT_FOUND', 'Notificación no encontrada.', 404)
    return _response(user, qs, item=_dto(row))


@never_cache
def leer_todas(request):
    user, qs, denied = _context(request, ('POST',))
    if denied is not None:
        return denied
    _, denied = body_json(request, set())
    if denied is not None:
        return denied
    updated = qs.filter(leida=False).update(leida=True, fecha_lectura=timezone.now())
    return _response(user, qs, updated=updated)
