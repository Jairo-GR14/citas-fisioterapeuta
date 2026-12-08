
from datetime import timedelta

from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.utils import timezone

from citas.models import Cita
from consultas.models import Consulta
from usuarios.api_views import body_json, error, identidad, metodo
from usuarios.models import PerfilUsuario

from .forms import ProgresoForm
from .models import Progreso


CAMPOS = {
    "movilidad",
    "nivel_dolor",
    "ejercicios_realizados",
    "avances",
    "observaciones",
    "recomendaciones",
}

CAMPOS_EDICION = CAMPOS | {"expectedRevision"}


def progreso_json(progreso, ocultar_observaciones=False):
    datos = {
        "id": str(progreso.pk),
        "consulta_id": str(progreso.consulta_id),
        "movilidad": progreso.movilidad,
        "nivel_dolor": progreso.nivel_dolor,
        "ejercicios_realizados": progreso.ejercicios_realizados,
        "avances": progreso.avances,
        "observaciones": progreso.observaciones,
        "recomendaciones": progreso.recomendaciones,
        "fecha_registro": progreso.fecha_registro.isoformat(),
        "fecha_actualizacion": progreso.fecha_actualizacion.isoformat(),
        "revision": progreso.fecha_actualizacion.isoformat(),
    }

    if ocultar_observaciones:
        datos.pop("observaciones", None)

    return datos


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


def comprobar_estado(consulta):
    if consulta.cita.estado != Cita.Estado.EN_PROCESO:
        return error(
            "CONFLICT",
            "La cita debe estar en proceso para modificar el progreso.",
            409,
        )

    return None


def validar_datos(datos):
    for campo in CAMPOS - {"nivel_dolor"}:
        if campo in datos and not isinstance(datos[campo], str):
            return error(
                "VALIDATION_ERROR",
                f"El campo {campo} debe ser texto.",
                400,
            )

    if "nivel_dolor" in datos:
        dolor = datos["nivel_dolor"]

        if dolor is not None:
            if type(dolor) is not int or not 0 <= dolor <= 10:
                return error(
                    "VALIDATION_ERROR",
                    "El nivel de dolor debe ser un entero entre 0 y 10.",
                    400,
                )

    return None


def errores_formulario(formulario):
    return JsonResponse(
        {
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Los datos del progreso no son válidos.",
                "fields": formulario.errors.get_json_data(),
            }
        },
        status=400,
    )


def progreso_consulta(request, consulta_id):
    fallo = metodo(request, {"GET", "POST", "PATCH"})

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

    escritura = request.method in {"POST", "PATCH"}

    if not tiene_permiso(usuario, consulta, escritura):
        return error(
            "FORBIDDEN",
            "No tienes permiso para acceder a este progreso.",
            403,
        )

    progreso = Progreso.objects.filter(
        consulta=consulta
    ).first()

    if request.method == "GET":
        if progreso is None:
            return error(
                "NOT_FOUND",
                "Progreso no encontrado.",
                404,
            )

        es_paciente = (
            usuario.perfil.rol == PerfilUsuario.Rol.PACIENTE
        )

        return JsonResponse({
            "item": progreso_json(
                progreso,
                ocultar_observaciones=es_paciente,
            )
        })

    fallo = comprobar_estado(consulta)

    if fallo:
        return fallo

    if request.method == "POST" and progreso is not None:
        return error(
            "CONFLICT",
            "Esta consulta ya tiene un registro de progreso.",
            409,
        )

    if request.method == "PATCH" and progreso is None:
        return error(
            "NOT_FOUND",
            "No existe progreso para actualizar.",
            404,
        )

    campos_permitidos = (
        CAMPOS_EDICION if request.method == "PATCH" else CAMPOS
    )

    datos, fallo = body_json(request, campos_permitidos)

    if fallo:
        return fallo

    if request.method == "PATCH":
        revision = datos.pop("expectedRevision", None)

        if not isinstance(revision, str) or not revision:
            return error(
                "VALIDATION_ERROR",
                "Debes proporcionar expectedRevision.",
                400,
            )

        fecha_original = progreso.fecha_actualizacion

        if revision != fecha_original.isoformat():
            return error(
                "CONFLICT",
                "El progreso fue modificado. Actualiza la pantalla.",
                409,
            )

    if not datos:
        return error(
            "VALIDATION_ERROR",
            "Debes proporcionar al menos un campo.",
            400,
        )

    fallo = validar_datos(datos)

    if fallo:
        return fallo

    if request.method == "POST":
        formulario = ProgresoForm(datos)

        if not formulario.is_valid():
            return errores_formulario(formulario)

        try:
            with transaction.atomic():
                progreso = formulario.save(commit=False)
                progreso.consulta = consulta
                progreso.save()
        except IntegrityError:
            return error(
                "CONFLICT",
                "Esta consulta ya tiene progreso registrado.",
                409,
            )

        return JsonResponse(
            {"item": progreso_json(progreso)},
            status=201,
        )

    valores = {
        campo: getattr(progreso, campo)
        for campo in CAMPOS
    }

    valores.update(datos)

    formulario = ProgresoForm(
        valores,
        instance=progreso,
    )

    if not formulario.is_valid():
        return errores_formulario(formulario)

    progreso_validado = formulario.save(commit=False)

    nueva_fecha = max(
        timezone.now(),
        fecha_original + timedelta(microseconds=1),
    )

    filas = Progreso.objects.filter(
        pk=progreso.pk,
        fecha_actualizacion=fecha_original,
    ).update(
        movilidad=progreso_validado.movilidad,
        nivel_dolor=progreso_validado.nivel_dolor,
        ejercicios_realizados=progreso_validado.ejercicios_realizados,
        avances=progreso_validado.avances,
        observaciones=progreso_validado.observaciones,
        recomendaciones=progreso_validado.recomendaciones,
        fecha_actualizacion=nueva_fecha,
    )

    if filas != 1:
        return error(
            "CONFLICT",
            "El progreso fue modificado. Actualiza la pantalla.",
            409,
        )

    progreso.refresh_from_db()

    return JsonResponse({
        "item": progreso_json(progreso)
    })
