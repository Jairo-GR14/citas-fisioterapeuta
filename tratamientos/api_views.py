
from datetime import timedelta

from django.http import JsonResponse
from django.utils import timezone

from citas.models import Cita
from consultas.models import Consulta
from usuarios.api_views import body_json, error, identidad, metodo
from usuarios.models import PerfilUsuario

from .forms import TratamientoForm
from .models import Tratamiento


CAMPOS = {
    "nombre",
    "descripcion",
    "objetivo",
    "fecha_inicio",
    "fecha_fin",
    "activo",
}

CAMPOS_EDICION = CAMPOS | {"expectedRevision"}


def tratamiento_json(tratamiento):
    return {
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
        "fecha_creacion": tratamiento.fecha_creacion.isoformat(),
        "fecha_actualizacion": tratamiento.fecha_actualizacion.isoformat(),
        "revision": tratamiento.fecha_actualizacion.isoformat(),
    }


def obtener_consulta(consulta_id):
    return Consulta.objects.select_related(
        "cita",
        "cita__paciente",
        "cita__fisioterapeuta",
    ).filter(pk=consulta_id).first()


def tiene_permiso(usuario, consulta, escritura=False):
    perfil = getattr(usuario, "perfil", None)

    if perfil is None or not perfil.activo:
        return False

    if perfil.rol == PerfilUsuario.Rol.FISIOTERAPEUTA:
        fisioterapeuta = consulta.cita.fisioterapeuta

        return (
            fisioterapeuta.activo
            and fisioterapeuta.usuario_id == perfil.pk
        )

    if not escritura and perfil.rol == PerfilUsuario.Rol.PACIENTE:
        paciente = consulta.cita.paciente

        return (
            paciente.activo
            and paciente.usuario_id == perfil.pk
        )

    return False


def comprobar_permiso(usuario, consulta, escritura=False):
    if not tiene_permiso(usuario, consulta, escritura):
        return error(
            "FORBIDDEN",
            "No tienes permiso para acceder a estos tratamientos.",
            403,
        )

    return None


def comprobar_estado(consulta):
    if consulta.cita.estado != Cita.Estado.EN_PROCESO:
        return error(
            "CONFLICT",
            "La cita debe estar en proceso para modificar tratamientos.",
            409,
        )

    return None


def comprobar_datos(datos):
    for campo in ("nombre", "descripcion", "objetivo"):
        if campo in datos and not isinstance(datos[campo], str):
            return error(
                "VALIDATION_ERROR",
                f"El campo {campo} debe ser texto.",
                400,
            )

    for campo in ("fecha_inicio", "fecha_fin"):
        if campo in datos:
            valor = datos[campo]

            if valor is not None and not isinstance(valor, str):
                return error(
                    "VALIDATION_ERROR",
                    f"El campo {campo} debe ser una fecha válida.",
                    400,
                )

    if "activo" in datos and not isinstance(datos["activo"], bool):
        return error(
            "VALIDATION_ERROR",
            "El campo activo debe ser booleano.",
            400,
        )

    return None


def errores_formulario(formulario):
    return JsonResponse(
        {
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Los datos del tratamiento no son válidos.",
                "fields": formulario.errors.get_json_data(),
            }
        },
        status=400,
    )


def tratamientos_consulta(request, consulta_id):
    fallo = metodo(request, {"GET", "POST"})
    if fallo:
        return fallo

    usuario, fallo = identidad(request)
    if fallo:
        return fallo

    consulta = obtener_consulta(consulta_id)
    if consulta is None:
        return error(
            "NOT_FOUND",
            "Consulta no encontrada.",
            404,
        )

    escritura = request.method == "POST"

    fallo = comprobar_permiso(usuario, consulta, escritura)
    if fallo:
        return fallo

    if request.method == "GET":
        tratamientos = Tratamiento.objects.filter(
            consulta=consulta
        ).order_by("-fecha_creacion", "-pk")

        return JsonResponse({
            "items": [
                tratamiento_json(tratamiento)
                for tratamiento in tratamientos
            ]
        })

    fallo = comprobar_estado(consulta)
    if fallo:
        return fallo

    datos, fallo = body_json(request, CAMPOS)
    if fallo:
        return fallo

    fallo = comprobar_datos(datos)
    if fallo:
        return fallo

    formulario = TratamientoForm({
        "activo": True,
        **datos,
    })

    if not formulario.is_valid():
        return errores_formulario(formulario)

    tratamiento = formulario.save(commit=False)
    tratamiento.consulta = consulta
    tratamiento.save()

    return JsonResponse(
        {"item": tratamiento_json(tratamiento)},
        status=201,
    )


def tratamiento_detalle_api(request, tratamiento_id):
    fallo = metodo(request, {"GET", "PATCH"})
    if fallo:
        return fallo

    usuario, fallo = identidad(request)
    if fallo:
        return fallo

    tratamiento = Tratamiento.objects.select_related(
        "consulta",
        "consulta__cita",
        "consulta__cita__paciente",
        "consulta__cita__fisioterapeuta",
    ).filter(pk=tratamiento_id).first()

    if tratamiento is None:
        return error(
            "NOT_FOUND",
            "Tratamiento no encontrado.",
            404,
        )

    escritura = request.method == "PATCH"

    fallo = comprobar_permiso(
        usuario,
        tratamiento.consulta,
        escritura,
    )
    if fallo:
        return fallo

    if request.method == "GET":
        return JsonResponse({
            "item": tratamiento_json(tratamiento)
        })

    fallo = comprobar_estado(tratamiento.consulta)
    if fallo:
        return fallo

    datos, fallo = body_json(request, CAMPOS_EDICION)
    if fallo:
        return fallo

    revision = datos.pop("expectedRevision", None)

    if not isinstance(revision, str) or not revision:
        return error(
            "VALIDATION_ERROR",
            "Debes proporcionar expectedRevision.",
            400,
        )

    fecha_original = tratamiento.fecha_actualizacion

    if revision != fecha_original.isoformat():
        return error(
            "CONFLICT",
            "El tratamiento fue modificado. Actualiza la pantalla.",
            409,
        )

    if not datos:
        return error(
            "VALIDATION_ERROR",
            "Debes proporcionar al menos un campo.",
            400,
        )

    fallo = comprobar_datos(datos)
    if fallo:
        return fallo

    valores = {
        "nombre": tratamiento.nombre,
        "descripcion": tratamiento.descripcion,
        "objetivo": tratamiento.objetivo,
        "fecha_inicio": tratamiento.fecha_inicio,
        "fecha_fin": tratamiento.fecha_fin,
        "activo": tratamiento.activo,
    }

    valores.update(datos)

    formulario = TratamientoForm(
        valores,
        instance=tratamiento,
    )

    if not formulario.is_valid():
        return errores_formulario(formulario)

    tratamiento_validado = formulario.save(commit=False)

    nueva_fecha = max(
        timezone.now(),
        fecha_original + timedelta(microseconds=1),
    )

    filas = Tratamiento.objects.filter(
        pk=tratamiento.pk,
        fecha_actualizacion=fecha_original,
    ).update(
        nombre=tratamiento_validado.nombre,
        descripcion=tratamiento_validado.descripcion,
        objetivo=tratamiento_validado.objetivo,
        fecha_inicio=tratamiento_validado.fecha_inicio,
        fecha_fin=tratamiento_validado.fecha_fin,
        activo=tratamiento_validado.activo,
        fecha_actualizacion=nueva_fecha,
    )

    if filas != 1:
        return error(
            "CONFLICT",
            "El tratamiento fue modificado. Actualiza la pantalla.",
            409,
        )

    tratamiento.refresh_from_db()

    return JsonResponse({
        "item": tratamiento_json(tratamiento)
    })
