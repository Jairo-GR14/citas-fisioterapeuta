"""API JSON de consultas clínicas para la integración React + Vite.

Responsabilidad: Salazar (CRUD backend) bajo coordinación del Orquestador Backend.

Reutiliza los modelos Consulta/Cita, el formulario de cierre y las reglas de
negocio ya existentes en ``consultas/views.py``. No duplica la validación de
estado/horario de inicio ni la exigencia de valoración y diagnóstico al cerrar.

Conserva la autenticación de Django por sesión y la protección CSRF: ninguna
vista se declara ``csrf_exempt``. El cliente React debe enviar la cookie de
sesión y el encabezado ``X-CSRFToken`` en métodos mutables.

Política de acceso aplicada en este módulo:

- ADMINISTRADOR: puede listar y consultar metadatos de consultas, pero no
  recibe notas clínicas ni puede iniciar, valorar o finalizar.
- RECEPCIONISTA: sin acceso clínico (403).
- FISIOTERAPEUTA: solo consultas de citas asignadas a su propio perfil.
- PACIENTE: solo consultas de sus propias citas y sin notas clínicas ni
  diagnóstico.

No crea migraciones ni modifica modelos.
"""

import json
from decimal import Decimal, InvalidOperation

from django.db import transaction
from django.db.models import Q
from django.http import JsonResponse
from django.utils import timezone

from citas.models import Cita
from usuarios.models import PerfilUsuario

from . import views as consultas_views
from .forms import FinalizarConsultaForm
from .models import Consulta


# =========================================================
# JSON / SESION / AUDITORIA
# =========================================================

def error(codigo, mensaje, status):
    return JsonResponse(
        {'error': {'code': codigo, 'message': mensaje}},
        status=status,
    )


def metodo(request, permitidos):
    if request.method not in permitidos:
        response = error('METHOD_NOT_ALLOWED', 'Método no permitido.', 405)
        response['Allow'] = ', '.join(permitidos)
        return response
    return None


def body_json(request, permitidos):
    if request.content_type != 'application/json' or len(request.body) > 16384:
        return None, error(
            'BAD_REQUEST',
            'Se requiere JSON válido de tamaño limitado.',
            400,
        )
    try:
        data = json.loads(request.body.decode('utf-8'))
    except (ValueError, UnicodeDecodeError):
        return None, error('BAD_REQUEST', 'JSON inválido.', 400)
    if not isinstance(data, dict) or set(data) - permitidos:
        return None, error('VALIDATION_ERROR', 'Campos no permitidos.', 400)
    return data, None


def audit(actor, accion, descripcion):
    from administracion.models import RegistroActividad

    perfil = getattr(actor, 'perfil', None)
    RegistroActividad.objects.create(
        usuario=perfil,
        accion=accion,
        descripcion=descripcion,
        modulo='consultas_api',
    )


def identidad(request):
    user = request.user
    if not user.is_authenticated:
        return None, error('UNAUTHENTICATED', 'Se requiere iniciar sesión.', 401)
    if not user.is_active:
        return None, error('FORBIDDEN', 'Cuenta inactiva.', 403)
    perfil = getattr(user, 'perfil', None)
    if (perfil is None and not user.is_superuser) or (
        perfil is not None and not perfil.activo
    ):
        return None, error('FORBIDDEN', 'Perfil no disponible.', 403)
    return user, None


def rol_de_usuario(usuario):
    if not usuario.is_authenticated or not usuario.is_active:
        return None
    perfil = getattr(usuario, 'perfil', None)
    if perfil is not None and not perfil.activo:
        return None
    if usuario.is_superuser:
        return PerfilUsuario.Rol.ADMINISTRADOR
    if perfil is None:
        return None
    return perfil.rol


# =========================================================
# DTO
# =========================================================

ROLES_LECTURA = {
    PerfilUsuario.Rol.ADMINISTRADOR,
    PerfilUsuario.Rol.FISIOTERAPEUTA,
    PerfilUsuario.Rol.PACIENTE,
}


def _nombre(usuario):
    return usuario.get_full_name().strip() or usuario.username


def _iso(fecha):
    return fecha.isoformat() if fecha else None


def consulta_dto(consulta, rol):
    cita = consulta.cita
    item = {
        'id': str(consulta.pk),
        'appointmentId': str(cita.pk),
        'patientId': str(cita.paciente_id),
        'patientName': _nombre(cita.paciente.usuario.usuario),
        'physiotherapistId': str(cita.fisioterapeuta_id),
        'physiotherapistName': _nombre(cita.fisioterapeuta.usuario.usuario),
        'serviceId': str(cita.servicio_id),
        'serviceName': cita.servicio.nombre,
        'motivo': cita.motivo.nombre if cita.motivo_id else None,
        'date': cita.fecha.isoformat(),
        'time': cita.hora.strftime('%H:%M'),
        'status': cita.estado,
        'consultationStatus': (
            'FINALIZADA' if consulta.fecha_finalizacion else 'EN_PROCESO'
        ),
        'startedAt': _iso(consulta.fecha_inicio),
        'finishedAt': _iso(consulta.fecha_finalizacion),
        'createdAt': _iso(consulta.fecha_creacion),
        'updatedAt': _iso(consulta.fecha_actualizacion),
        'estimatedCostCents': int(cita.costo_estimado * 100),
        'finalCostCents': (
            int(cita.costo_final * 100)
            if cita.costo_final is not None else None
        ),
        'finalCost': (
            str(cita.costo_final)
            if cita.costo_final is not None else None
        ),
        'clinicalNotesRestricted': (
            rol != PerfilUsuario.Rol.FISIOTERAPEUTA
        ),
    }

    if rol == PerfilUsuario.Rol.FISIOTERAPEUTA:
        item.update({
            'valoracionInicial': consulta.valoracion_inicial,
            'diagnostico': consulta.diagnostico,
            'informacionAtencion': consulta.informacion_atencion,
            'observaciones': consulta.observaciones,
        })

    return item


# =========================================================
# CONSULTAS AUTORIZADAS POR ROL / PROPIEDAD
# =========================================================

def consultas_autorizadas(user):
    consultas = Consulta.objects.select_related(
        'cita__paciente__usuario__usuario',
        'cita__fisioterapeuta__usuario__usuario',
        'cita__servicio',
        'cita__motivo',
    )
    rol = rol_de_usuario(user)

    if rol == PerfilUsuario.Rol.ADMINISTRADOR:
        return consultas

    perfil = getattr(user, 'perfil', None)

    if rol == PerfilUsuario.Rol.FISIOTERAPEUTA:
        if perfil is None:
            return consultas.none()
        return consultas.filter(cita__fisioterapeuta__usuario=perfil)

    if rol == PerfilUsuario.Rol.PACIENTE:
        if perfil is None:
            return consultas.none()
        return consultas.filter(cita__paciente__usuario=perfil)

    return consultas.none()


def _consulta_escritura(user, consulta_id):
    """Consulta asignada al fisioterapeuta; None si no existe o no es suya."""
    perfil = getattr(user, 'perfil', None)
    if perfil is None:
        return None
    return Consulta.objects.select_related(
        'cita__fisioterapeuta',
        'cita__paciente__usuario__usuario',
        'cita__servicio',
        'cita__motivo',
    ).filter(
        pk=consulta_id,
        cita__fisioterapeuta__usuario=perfil,
    ).first()


def _entero_positivo(valor):
    if isinstance(valor, bool):
        return None
    if isinstance(valor, int):
        return valor if valor > 0 else None
    if isinstance(valor, str) and valor.strip().isdigit():
        numero = int(valor.strip())
        return numero if numero > 0 else None
    return None


# =========================================================
# LISTAR CONSULTAS
# =========================================================

def consultas_listar(request, user):
    rol = rol_de_usuario(user)
    if rol not in ROLES_LECTURA:
        return error(
            'FORBIDDEN',
            'No tienes acceso clínico a consultas.',
            403,
        )

    consultas = consultas_autorizadas(user)

    estado = request.GET.get('estado', '').strip()
    if estado:
        if estado not in Cita.Estado.values:
            return error('VALIDATION_ERROR', 'Estado no válido.', 400)
        consultas = consultas.filter(cita__estado=estado)

    buscar = request.GET.get('buscar', '').strip()
    if buscar:
        consultas = consultas.filter(
            Q(cita__paciente__usuario__usuario__first_name__icontains=buscar)
            | Q(cita__paciente__usuario__usuario__last_name__icontains=buscar)
            | Q(cita__fisioterapeuta__usuario__usuario__first_name__icontains=buscar)
            | Q(cita__fisioterapeuta__usuario__usuario__last_name__icontains=buscar)
            | Q(cita__servicio__nombre__icontains=buscar)
        )

    consultas = consultas.order_by(
        '-cita__fecha',
        '-cita__hora',
        '-pk',
    )
    return JsonResponse({
        'items': [consulta_dto(consulta, rol) for consulta in consultas],
    })


# =========================================================
# INICIAR CONSULTA DESDE CITA CONFIRMADA
# =========================================================

CAMPOS_INICIAR = {'citaId', 'appointmentId'}


def consultas_iniciar(request, user):
    if rol_de_usuario(user) != PerfilUsuario.Rol.FISIOTERAPEUTA:
        return error(
            'FORBIDDEN',
            'Solo el fisioterapeuta asignado puede iniciar consultas.',
            403,
        )

    data, fallo = body_json(request, CAMPOS_INICIAR)
    if fallo:
        return fallo

    cita_id = _entero_positivo(
        data.get('citaId', data.get('appointmentId'))
    )
    if cita_id is None:
        return error('VALIDATION_ERROR', 'Indica una cita válida.', 400)

    perfil = getattr(user, 'perfil', None)
    cita = Cita.objects.select_related(
        'fisioterapeuta',
        'paciente',
        'servicio',
        'motivo',
    ).filter(pk=cita_id, fisioterapeuta__usuario=perfil).first()
    if cita is None:
        return error('NOT_FOUND', 'Cita no encontrada.', 404)

    existente = Consulta.objects.filter(cita=cita).first()
    if existente is not None:
        return error(
            'CONFLICT',
            'La cita ya tiene una consulta registrada.',
            409,
        )

    motivo = consultas_views._motivo_inicio_no_permitido(cita)
    if motivo:
        return error('CONFLICT', motivo, 409)

    with transaction.atomic():
        # Orden de bloqueo: primero la cita y después la consulta.
        cita_actual = Cita.objects.select_for_update().get(pk=cita.pk)

        if cita_actual.fisioterapeuta.usuario_id != perfil.pk:
            return error('NOT_FOUND', 'Cita no encontrada.', 404)

        if Consulta.objects.filter(cita=cita_actual).exists():
            return error(
                'CONFLICT',
                'La cita ya tiene una consulta registrada.',
                409,
            )

        motivo = consultas_views._motivo_inicio_no_permitido(cita_actual)
        if motivo:
            return error('CONFLICT', motivo, 409)

        consulta = Consulta.objects.create(
            cita=cita_actual,
            fecha_inicio=timezone.now(),
        )
        cita_actual.estado = Cita.Estado.EN_PROCESO
        cita_actual.save(
            update_fields=['estado', 'fecha_actualizacion'],
        )
        audit(
            user,
            'INICIAR_CONSULTA_API',
            f'Consulta {consulta.pk} iniciada para la cita {cita_actual.pk}.',
        )

    consulta = consultas_autorizadas(user).get(pk=consulta.pk)
    return JsonResponse(
        {'item': consulta_dto(consulta, PerfilUsuario.Rol.FISIOTERAPEUTA)},
        status=201,
    )


# =========================================================
# COLECCION (GET / POST)
# =========================================================

def consultas_collection(request):
    fallo = metodo(request, {'GET', 'POST'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo
    if request.method == 'GET':
        return consultas_listar(request, user)
    return consultas_iniciar(request, user)


# =========================================================
# DETALLE
# =========================================================

def consulta_detalle(request, consulta_id):
    fallo = metodo(request, {'GET'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo

    rol = rol_de_usuario(user)
    if rol not in ROLES_LECTURA:
        return error(
            'FORBIDDEN',
            'No tienes acceso clínico a consultas.',
            403,
        )

    consulta = consultas_autorizadas(user).filter(pk=consulta_id).first()
    if consulta is None:
        return error('NOT_FOUND', 'Consulta no encontrada.', 404)

    return JsonResponse({'item': consulta_dto(consulta, rol)})


# =========================================================
# VALORACION CLINICA (REGISTRAR / EDITAR)
# =========================================================

ALIAS_VALORACION = {
    'valoracionInicial': 'valoracion_inicial',
    'valoracion_inicial': 'valoracion_inicial',
    'diagnostico': 'diagnostico',
    'informacionAtencion': 'informacion_atencion',
    'informacion_atencion': 'informacion_atencion',
    'observaciones': 'observaciones',
}


def _normalizar_valoracion(data):
    cambios = {}
    for clave, valor in data.items():
        campo = ALIAS_VALORACION[clave]
        if campo in cambios:
            return None, f'El campo {campo} está repetido.'
        if valor is not None and not isinstance(valor, str):
            return None, f'El campo {clave} debe ser texto.'
        cambios[campo] = (valor or '').strip()
    return cambios, None


def _consulta_en_proceso(consulta):
    if consulta.fecha_finalizacion is not None:
        return error('CONFLICT', 'La consulta ya está finalizada.', 409)
    if consulta.cita.estado == Cita.Estado.FINALIZADA:
        return error('CONFLICT', 'La consulta ya está finalizada.', 409)
    if consulta.cita.estado != Cita.Estado.EN_PROCESO:
        return error(
            'CONFLICT',
            'Solo puedes modificar una consulta en proceso.',
            409,
        )
    return None


def consulta_valoracion(request, consulta_id):
    fallo = metodo(request, {'PATCH', 'PUT'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo

    if rol_de_usuario(user) != PerfilUsuario.Rol.FISIOTERAPEUTA:
        return error(
            'FORBIDDEN',
            'Solo el fisioterapeuta asignado puede registrar valoraciones.',
            403,
        )

    consulta = _consulta_escritura(user, consulta_id)
    if consulta is None:
        return error('NOT_FOUND', 'Consulta no encontrada.', 404)

    fallo = _consulta_en_proceso(consulta)
    if fallo:
        return fallo

    data, fallo = body_json(request, set(ALIAS_VALORACION))
    if fallo:
        return fallo

    cambios, mensaje = _normalizar_valoracion(data)
    if mensaje:
        return error('VALIDATION_ERROR', mensaje, 400)
    if not cambios:
        return error(
            'VALIDATION_ERROR',
            'No hay cambios para guardar.',
            400,
        )

    perfil = getattr(user, 'perfil', None)

    with transaction.atomic():
        # Mismo orden que el cierre: cita bloqueada antes que la consulta.
        cita_actual = Cita.objects.select_for_update().get(
            pk=consulta.cita_id,
        )

        consulta_actual = Consulta.objects.select_for_update().get(
            pk=consulta.pk,
            cita=cita_actual,
        )

        if cita_actual.fisioterapeuta.usuario_id != perfil.pk:
            return error('NOT_FOUND', 'Consulta no encontrada.', 404)

        fallo = _consulta_en_proceso(consulta_actual)
        if fallo:
            return fallo

        for campo, valor in cambios.items():
            setattr(consulta_actual, campo, valor)

        consulta_actual.save(
            update_fields=[*cambios.keys(), 'fecha_actualizacion'],
        )
        audit(
            user,
            'VALORACION_CONSULTA_API',
            f'Valoración actualizada en la consulta {consulta_actual.pk}.',
        )

    consulta = consultas_autorizadas(user).get(pk=consulta.pk)
    return JsonResponse({
        'item': consulta_dto(consulta, PerfilUsuario.Rol.FISIOTERAPEUTA),
    })


# =========================================================
# FINALIZAR CONSULTA CON COSTO FINAL
# =========================================================

CAMPOS_FINALIZAR = {'costoFinal', 'costo_final', 'costoFinalCents'}


def _costo_final(data):
    presentes = [clave for clave in CAMPOS_FINALIZAR if clave in data]
    if len(presentes) != 1:
        return None, 'Indica el costo final una sola vez.'
    clave = presentes[0]
    valor = data[clave]

    if clave == 'costoFinalCents':
        if isinstance(valor, bool) or not isinstance(valor, int):
            return None, 'costoFinalCents debe ser un entero.'
        if valor < 0:
            return None, 'El costo final no puede ser negativo.'
        costo = Decimal(valor) / Decimal('100')
    else:
        if isinstance(valor, bool) or not isinstance(
            valor, (str, int, float, Decimal)
        ):
            return None, 'El costo final no es válido.'
        try:
            costo = Decimal(str(valor).strip())
        except InvalidOperation:
            return None, 'El costo final no es válido.'

    if not costo.is_finite() or costo < 0:
        return None, 'El costo final no puede ser negativo.'

    formulario = FinalizarConsultaForm(data={'costo_final': costo})
    if not formulario.is_valid():
        return None, 'El costo final no es válido.'

    return formulario.cleaned_data['costo_final'], None


def consulta_finalizar(request, consulta_id):
    fallo = metodo(request, {'POST'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo

    if rol_de_usuario(user) != PerfilUsuario.Rol.FISIOTERAPEUTA:
        return error(
            'FORBIDDEN',
            'Solo el fisioterapeuta asignado puede finalizar consultas.',
            403,
        )

    consulta = _consulta_escritura(user, consulta_id)
    if consulta is None:
        return error('NOT_FOUND', 'Consulta no encontrada.', 404)

    data, fallo = body_json(request, CAMPOS_FINALIZAR)
    if fallo:
        return fallo

    costo_final, mensaje = _costo_final(data)
    if mensaje:
        return error('VALIDATION_ERROR', mensaje, 400)

    if consulta.fecha_finalizacion is not None or (
        consulta.cita.estado == Cita.Estado.FINALIZADA
    ):
        return error('CONFLICT', 'La consulta ya está finalizada.', 409)

    if consulta.cita.estado != Cita.Estado.EN_PROCESO:
        return error(
            'CONFLICT',
            'La consulta debe estar en proceso para finalizarla.',
            409,
        )

    if not consultas_views.valoracion_completa(consulta):
        return error(
            'VALIDATION_ERROR',
            'Debes registrar la valoración inicial y el diagnóstico '
            'antes de finalizar.',
            400,
        )

    perfil = getattr(user, 'perfil', None)

    with transaction.atomic():
        # Orden de bloqueo: primero la cita y después la consulta.
        cita_actual = Cita.objects.select_for_update().get(
            pk=consulta.cita_id,
        )

        consulta_actual = Consulta.objects.select_for_update().get(
            pk=consulta.pk,
            cita=cita_actual,
        )

        if cita_actual.fisioterapeuta.usuario_id != perfil.pk:
            return error('NOT_FOUND', 'Consulta no encontrada.', 404)

        if consulta_actual.fecha_finalizacion is not None or (
            cita_actual.estado == Cita.Estado.FINALIZADA
        ):
            return error('CONFLICT', 'La consulta ya está finalizada.', 409)

        if cita_actual.estado != Cita.Estado.EN_PROCESO:
            return error(
                'CONFLICT',
                'La consulta debe estar en proceso para finalizarla.',
                409,
            )

        if not consultas_views.valoracion_completa(consulta_actual):
            return error(
                'VALIDATION_ERROR',
                'Debes registrar la valoración inicial y el diagnóstico '
                'antes de finalizar.',
                400,
            )

        consulta_actual.fecha_finalizacion = timezone.now()
        consulta_actual.save(
            update_fields=['fecha_finalizacion', 'fecha_actualizacion'],
        )

        cita_actual.costo_final = costo_final
        cita_actual.estado = Cita.Estado.FINALIZADA
        cita_actual.save(
            update_fields=[
                'costo_final',
                'estado',
                'fecha_actualizacion',
            ],
        )

        audit(
            user,
            'FINALIZAR_CONSULTA_API',
            f'Consulta {consulta_actual.pk} finalizada; '
            f'costo registrado en la cita {cita_actual.pk}.',
        )

    consulta = consultas_autorizadas(user).get(pk=consulta.pk)
    return JsonResponse({
        'item': consulta_dto(consulta, PerfilUsuario.Rol.FISIOTERAPEUTA),
    })
