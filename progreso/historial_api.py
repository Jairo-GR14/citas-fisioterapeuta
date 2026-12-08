
from django.http import JsonResponse

from pacientes.models import Paciente
from tratamientos.models import Tratamiento
from usuarios.api_views import error, identidad, metodo
from usuarios.models import PerfilUsuario

from .models import Progreso


def historial_paciente(request):
    fallo = metodo(request, {"GET"})
    if fallo:
        return fallo

    usuario, fallo = identidad(request)
    if fallo:
        return fallo

    perfil = getattr(usuario, "perfil", None)

    if perfil is None or perfil.rol != PerfilUsuario.Rol.PACIENTE:
        return error(
            "FORBIDDEN",
            "Acceso exclusivo del paciente.",
            403,
        )

    paciente = Paciente.objects.filter(
        usuario=perfil,
        activo=True,
    ).first()

    if paciente is None:
        return error(
            "FORBIDDEN",
            "Paciente no disponible.",
            403,
        )

    progresos = Progreso.objects.filter(
        consulta__cita__paciente=paciente,
    ).select_related(
        "consulta__cita",
    ).order_by(
        "-consulta__cita__fecha",
        "-consulta__cita__hora",
        "-pk",
    )

    tratamientos = Tratamiento.objects.filter(
        consulta__cita__paciente=paciente,
    ).select_related(
        "consulta__cita",
    ).order_by(
        "-consulta__cita__fecha",
        "-consulta__cita__hora",
        "-pk",
    )

    items = [
        {
            "id": str(progreso.pk),
            "consulta_id": str(progreso.consulta_id),
            "fecha": progreso.consulta.cita.fecha.isoformat(),
            "movilidad": progreso.movilidad,
            "nivel_dolor": progreso.nivel_dolor,
            "ejercicios_realizados": progreso.ejercicios_realizados,
            "avances": progreso.avances,
            "recomendaciones": progreso.recomendaciones,
        }
        for progreso in progresos
    ]

    tratamientos_json = [
        {
            "id": str(tratamiento.pk),
            "consulta_id": str(tratamiento.consulta_id),
            "nombre": tratamiento.nombre,
            "descripcion": tratamiento.descripcion,
            "objetivo": tratamiento.objetivo,
            "fecha_inicio": (
                tratamiento.fecha_inicio.isoformat()
                if tratamiento.fecha_inicio else None
            ),
            "fecha_fin": (
                tratamiento.fecha_fin.isoformat()
                if tratamiento.fecha_fin else None
            ),
            "activo": tratamiento.activo,
        }
        for tratamiento in tratamientos
    ]

    return JsonResponse({
        "items": items,
        "treatments": tratamientos_json,
    })
