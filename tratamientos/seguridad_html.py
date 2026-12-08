"""Acceso clínico y actualización optimista para vistas HTML de Kevin.

No altera los permisos de Consultas ni otros módulos del equipo.
"""
from datetime import timedelta

from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.utils import timezone

from citas.models import Cita
from usuarios.models import PerfilUsuario


def exigir_fisioterapeuta_asignado(request, cita):
    usuario = request.user
    perfil = getattr(usuario, "perfil", None)

    if (
        not usuario.is_authenticated
        or not usuario.is_active
        or usuario.is_superuser
        or perfil is None
        or not perfil.activo
        or perfil.rol != PerfilUsuario.Rol.FISIOTERAPEUTA
        or not cita.fisioterapeuta.activo
        or cita.fisioterapeuta.usuario_id != perfil.pk
    ):
        raise PermissionDenied("Acceso reservado al fisioterapeuta activo y asignado.")


def actualizar_con_revision(request, cita, registro, datos):
    """Devuelve 'ok', 'estado' o 'conflicto' sin sobrescribir versiones viejas.

    Bloquea la misma Cita que usa el cierre D6 en PostgreSQL y compara el
    timestamp persistido en un UPDATE condicional. Sin migraciones nuevas.
    """
    fecha_original = registro.fecha_actualizacion
    nueva_fecha = max(timezone.now(), fecha_original + timedelta(microseconds=1))

    with transaction.atomic():
        cita_actual = Cita.objects.select_related(
            "fisioterapeuta",
        ).select_for_update().get(pk=cita.pk)
        exigir_fisioterapeuta_asignado(request, cita_actual)

        if cita_actual.estado != Cita.Estado.EN_PROCESO:
            return "estado"

        filas = type(registro).objects.filter(
            pk=registro.pk,
            fecha_actualizacion=fecha_original,
        ).update(**datos, fecha_actualizacion=nueva_fecha)

    return "ok" if filas == 1 else "conflicto"
