from django.contrib import messages
from django.shortcuts import get_object_or_404, redirect, render

from citas.models import Cita
from consultas.views import obtener_consulta
from usuarios.decorators import rol_requerido

from .forms import ProgresoForm
from .models import Progreso
from tratamientos.seguridad_html import (
    actualizar_con_revision,
    exigir_fisioterapeuta_asignado,
)
from usuarios.models import PerfilUsuario
from django.core.exceptions import PermissionDenied


# =========================================================
# REGISTRAR PROGRESO
# =========================================================

@rol_requerido(["ADMINISTRADOR", "FISIOTERAPEUTA"])
def registrar_progreso(request, consulta_id):

    consulta = obtener_consulta(
        request,
        consulta_id,
    )
    exigir_fisioterapeuta_asignado(request, consulta.cita)

    # Comprobar que la consulta esté en proceso
    if consulta.cita.estado != Cita.Estado.EN_PROCESO:

        messages.error(
            request,
            "Solo puedes registrar progreso en "
            "consultas que estén en proceso.",
        )

        return redirect(
            "consultas:detalle_consulta",
            consulta_id=consulta.id,
        )

    # Evitar crear dos registros para la misma consulta
    if Progreso.objects.filter(consulta=consulta).exists():

        messages.info(
            request,
            "Esta consulta ya tiene un registro de progreso.",
        )

        return redirect(
            "progreso:editar_progreso",
            consulta_id=consulta.id,
        )

    if request.method == "POST":

        formulario = ProgresoForm(request.POST)

        if formulario.is_valid():

            progreso = formulario.save(commit=False)

            progreso.consulta = consulta

            progreso.save()

            messages.success(
                request,
                "Progreso registrado correctamente.",
            )

            return redirect(
                "progreso:detalle_progreso",
                consulta_id=consulta.id,
            )

    else:

        formulario = ProgresoForm()

    return render(
        request,
        "progreso/registrar_progreso.html",
        {
            "formulario": formulario,
            "consulta": consulta,
            "cita": consulta.cita,
            "es_edicion": False,
        },
    )


# =========================================================
# EDITAR PROGRESO
# =========================================================

@rol_requerido(["ADMINISTRADOR", "FISIOTERAPEUTA"])
def editar_progreso(request, consulta_id):
    consulta = obtener_consulta(request, consulta_id)
    exigir_fisioterapeuta_asignado(request, consulta.cita)

    progreso = get_object_or_404(Progreso, consulta=consulta)

    if consulta.cita.estado != Cita.Estado.EN_PROCESO:
        messages.error(request, "No puedes modificar progreso de una consulta finalizada.")
        return redirect("progreso:detalle_progreso", consulta_id=consulta.id)

    error_concurrencia = None
    codigo = 200
    revision = progreso.fecha_actualizacion.isoformat()

    if request.method == "POST":
        formulario = ProgresoForm(request.POST, instance=progreso)
        version_solicitada = request.POST.get("expectedRevision", "")

        if version_solicitada != revision:
            codigo = 409
            revision = ""  # No permitirá volver a enviar sin recargar la página.
            error_concurrencia = (
                "El progreso cambió desde que abriste esta página. "
                "Recarga para consultar la última versión antes de editar."
            )
        elif formulario.is_valid():
            validado = formulario.save(commit=False)
            campos = {
                campo: getattr(validado, campo)
                for campo in ProgresoForm.Meta.fields
            }
            resultado = actualizar_con_revision(request, consulta.cita, progreso, campos)

            if resultado == "ok":
                messages.success(request, "Progreso actualizado correctamente.")
                return redirect("progreso:detalle_progreso", consulta_id=consulta.id)

            if resultado == "estado":
                messages.error(request, "La cita ya no está en proceso.")
                return redirect("progreso:detalle_progreso", consulta_id=consulta.id)

            codigo = 409
            revision = ""
            error_concurrencia = (
                "Otra edición se guardó antes que la tuya. "
                "Recarga la página para evitar sobrescribir datos."
            )
    else:
        formulario = ProgresoForm(instance=progreso)

    return render(
        request,
        "progreso/registrar_progreso.html",
        {
            "formulario": formulario,
            "progreso": progreso,
            "consulta": consulta,
            "cita": consulta.cita,
            "es_edicion": True,
            "revision": revision,
            "error_concurrencia": error_concurrencia,
        },
        status=codigo,
    )


# =========================================================
# DETALLE DEL PROGRESO
# =========================================================

@rol_requerido(["ADMINISTRADOR", "FISIOTERAPEUTA"])
def detalle_progreso(request, consulta_id):

    consulta = obtener_consulta(
        request,
        consulta_id,
    )
    exigir_fisioterapeuta_asignado(request, consulta.cita)

    progreso = get_object_or_404(
        Progreso,
        consulta=consulta,
    )

    return render(
        request,
        "progreso/detalle_progreso.html",
        {
            "progreso": progreso,
            "consulta": consulta,
            "cita": consulta.cita,
        },
    )


# =========================================================
# PROGRESO VISIBLE PARA EL PACIENTE
# =========================================================

@rol_requerido(["PACIENTE"])
def progreso_paciente(request, consulta_id):

    # El decorador general permite superusuarios; este endpoint clínico no.
    perfil = getattr(request.user, "perfil", None)
    if (
        request.user.is_superuser
        or perfil is None
        or not perfil.activo
        or perfil.rol != PerfilUsuario.Rol.PACIENTE
    ):
        raise PermissionDenied("Acceso exclusivo del paciente activo.")

    # El paciente únicamente puede consultar su propio progreso.
    progreso = get_object_or_404(
        Progreso.objects.select_related(
            "consulta",
            "consulta__cita",
            "consulta__cita__paciente",
            "consulta__cita__fisioterapeuta",
        ),
        consulta_id=consulta_id,
        consulta__cita__paciente__usuario__usuario=request.user,
        consulta__cita__paciente__activo=True,
    )

    consulta = progreso.consulta

    return render(
        request,
        "progreso/progreso_paciente.html",
        {
            "progreso": progreso,
            "consulta": consulta,
            "cita": consulta.cita,
        },
    )