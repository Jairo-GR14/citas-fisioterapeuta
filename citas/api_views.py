"""API JSON de citas para la integracion React + Vite.

Responsabilidad: Salazar (CRUD backend) bajo coordinacion del Orquestador Backend.
Reutiliza CitaForm, EditarCitaForm, disponibilidad_views y las politicas de citas
existentes; no duplica reglas de negocio.
"""

import json
from datetime import datetime, timedelta

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import JsonResponse
from django.utils import timezone
from django.utils.dateparse import parse_date

from citas import disponibilidad_views, views as citas_views
from citas.disponibilidad_views import (
    construir_horarios_disponibles,
    fisioterapeutas_activos,
    identificador_valido,
    convertir_fecha,
)
from citas.forms import CitaForm, EditarCitaForm
from citas.models import Cita, MotivoConsulta
from citas.views import MOTIVOS_CANCELACION, ROLES_AGENDAR, ROLES_GESTION

from pacientes.models import Paciente
from precios.models import Servicio

from usuarios.models import PerfilUsuario

User = get_user_model()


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
        response = error('METHOD_NOT_ALLOWED', 'Metodo no permitido.', 405)
        response['Allow'] = ', '.join(permitidos)
        return response
    return None


def body_json(request, permitidos):
    if request.content_type != 'application/json' or len(request.body) > 16384:
        return None, error('BAD_REQUEST', 'Se requiere JSON valido de tamano limitado.', 400)
    try:
        data = json.loads(request.body.decode('utf-8'))
    except (ValueError, UnicodeDecodeError):
        return None, error('BAD_REQUEST', 'JSON invalido.', 400)
    if not isinstance(data, dict) or set(data) - permitidos:
        return None, error('VALIDATION_ERROR', 'Campos no permitidos.', 400)
    return data, None


def audit(actor, accion, descripcion, modulo='citas_api'):
    from administracion.models import RegistroActividad
    perfil = getattr(actor, 'perfil', None)
    RegistroActividad.objects.create(
        usuario=perfil,
        accion=accion,
        descripcion=descripcion,
        modulo=modulo,
    )


def identidad(request, admin=False):
    user = request.user
    if not user.is_authenticated:
        return None, error('UNAUTHENTICATED', 'Se requiere iniciar sesion.', 401)
    if not user.is_active:
        return None, error('FORBIDDEN', 'Cuenta inactiva.', 403)
    perfil = getattr(user, 'perfil', None)
    if (perfil is None and not user.is_superuser) or (perfil is not None and not perfil.activo):
        return None, error('FORBIDDEN', 'Perfil no disponible.', 403)
    if admin and not (user.is_superuser or (perfil and perfil.rol == PerfilUsuario.Rol.ADMINISTRADOR)):
        return None, error('FORBIDDEN', 'Acceso exclusivo del administrador.', 403)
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
# ROL / DTO
# =========================================================

def cita_dto(cita):
    paciente = cita.paciente
    fisioterapeuta = cita.fisioterapeuta
    servicio = cita.servicio
    return {
        'id': str(cita.pk),
        'patientId': str(paciente.pk),
        'patientName': (paciente.usuario.usuario.get_full_name().strip() or paciente.usuario.usuario.username),
        'physiotherapistId': str(fisioterapeuta.pk),
        'physiotherapistName': (fisioterapeuta.usuario.usuario.get_full_name().strip() or fisioterapeuta.usuario.usuario.username),
        'serviceId': str(servicio.pk),
        'serviceName': servicio.nombre,
        'date': cita.fecha.isoformat(),
        'time': cita.hora.strftime('%H:%M'),
        'status': cita.estado,
        'estimatedCostCents': int(cita.costo_estimado * 100),
        'duracion_minutos': cita.duracion_minutos,
        'motivo': cita.motivo.nombre if cita.motivo else None,
    }


# =========================================================
# LISTAR / CREAR CITAS (COLECCION)
# =========================================================

CAMPOS_FILTROS_CITAS = {'buscar', 'fecha', 'estado'}
CAMPOS_CREAR_CITA = {'patientId', 'physiotherapistId', 'serviceId', 'motivo', 'date', 'time', 'observaciones'}


def citas_listar(request, user):
    rol = rol_de_usuario(user)
    if rol is None:
        return error('FORBIDDEN', 'Perfil no disponible.', 403)

    citas = citas_views.obtener_citas_permitidas(user).order_by('fecha', 'hora', 'pk')

    buscar = request.GET.get('buscar', '').strip()
    if buscar:
        citas = citas.filter(
            Q(paciente__usuario__usuario__first_name__icontains=buscar)
            | Q(paciente__usuario__usuario__last_name__icontains=buscar)
            | Q(servicio__nombre__icontains=buscar)
        )
    fecha = convertir_fecha(request.GET.get('fecha', ''))
    if fecha:
        citas = citas.filter(fecha=fecha)
    estado = request.GET.get('estado', '')
    if estado:
        citas = citas.filter(estado=estado)

    items = [cita_dto(c) for c in citas]
    return JsonResponse({'items': items})


def _resolver_cita(user, data):
    rol = rol_de_usuario(user)
    fecha = parse_date(data.get('date') or '')
    hora = data.get('time') or ''
    paciente_id = data.get('patientId')
    fisio_id = data.get('physiotherapistId')
    servicio_id = data.get('serviceId')
    motivo_id = data.get('motivo')

    if rol == 'PACIENTE':
        paciente = getattr(user.perfil, 'paciente', None)
        if paciente is None:
            return None, error('FORBIDDEN', 'El paciente no tiene registro activo.', 403)
        paciente_id = str(paciente.pk)
    elif not paciente_id:
        return None, error('VALIDATION_ERROR', 'Selecciona un paciente.', 400)

    if not (isinstance(fisio_id, str) and identificador_valido(fisio_id)):
        return None, error('VALIDATION_ERROR', 'Selecciona un fisioterapeuta valido.', 400)
    if not (isinstance(servicio_id, str) and identificador_valido(servicio_id)):
        return None, error('VALIDATION_ERROR', 'Selecciona un servicio valido.', 400)
    if not (isinstance(motivo_id, str) and identificador_valido(motivo_id)):
        return None, error('VALIDATION_ERROR', 'Selecciona un motivo valido.', 400)
    if not fecha or not hora:
        return None, error('VALIDATION_ERROR', 'Selecciona fecha y horario.', 400)

    return {
        'paciente': paciente_id,
        'fisioterapeuta': fisio_id,
        'servicio': servicio_id,
        'motivo': motivo_id,
        'fecha': fecha,
        'hora': hora,
        'observaciones': data.get('observaciones') or '',
    }, None


def citas_crear(request, user):
    rol = rol_de_usuario(user)
    if rol not in ROLES_AGENDAR:
        return error('FORBIDDEN', 'No tienes permiso para agendar citas.', 403)

    data, fallo = body_json(request, CAMPOS_CREAR_CITA)
    if fallo:
        return fallo

    resolucion, fallo = _resolver_cita(user, data)
    if fallo:
        return fallo
    datos = resolucion

    formulario = CitaForm(data=datos)
    if not formulario.is_valid():
        return error('VALIDATION_ERROR', 'La cita no pudo validarse; verifica los datos.', 400)

    cita = formulario.save(commit=False)
    cita.costo_estimado = cita.servicio.precio_base
    cita.estado = Cita.Estado.PROGRAMADA
    try:
        with transaction.atomic():
            cita.save()
    except IntegrityError:
        return error('CONFLICT', 'El horario acaba de ocuparse; selecciona otro.', 409)

    return JsonResponse({'item': cita_dto(cita)}, status=201)


def citas_collection(request):
    fallo = metodo(request, {'GET', 'POST'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo
    if request.method == 'GET':
        return citas_listar(request, user)
    return citas_crear(request, user)


# =========================================================
# DETALLE / REPROGRAMAR (GET / PATCH)
# =========================================================

CAMPOS_EDITAR_CITA = {'fisioterapeutaId', 'serviceId', 'date', 'time', 'motivo', 'observaciones'}


def cita_permitida(user, cita):
    rol = rol_de_usuario(user)
    if rol in ROLES_GESTION:
        return True
    if rol == 'PACIENTE':
        return cita.paciente.usuario_id == user.perfil.pk
    return False


def cita_reprogramar(request, cita):
    if cita.estado not in (Cita.Estado.PROGRAMADA, Cita.Estado.CONFIRMADA):
        return error('CONFLICT', 'Esta cita ya no admite modificaciones.', 409)

    data, fallo = body_json(request, CAMPOS_EDITAR_CITA)
    if fallo:
        return fallo
    if not data:
        return error('VALIDATION_ERROR', 'No hay cambios para guardar.', 400)

    anterior = (
        cita.fisioterapeuta_id,
        cita.fecha,
        cita.hora,
        cita.servicio_id,
    )

    formulario = EditarCitaForm(
        data={
            'fisioterapeuta': data.get('fisioterapeutaId') or str(cita.fisioterapeuta_id),
            'servicio': data.get('serviceId') or str(cita.servicio_id),
            'fecha': data.get('date') or cita.fecha.isoformat(),
            'hora': data.get('time') or cita.hora.strftime('%H:%M'),
            'motivo': data.get('motivo') or str(cita.motivo_id),
            'observaciones': data.get('observaciones') if 'observaciones' in data else cita.observaciones,
        },
        instance=cita,
    )
    if not formulario.is_valid():
        return error('VALIDATION_ERROR', 'La cita no pudo validarse; verifica los datos.', 400)
    editada = formulario.save(commit=False)

    nuevo = (editada.fisioterapeuta_id, editada.fecha, editada.hora, editada.servicio_id)
    if nuevo != anterior:
        editada.estado = Cita.Estado.PROGRAMADA
    if editada.servicio_id != anterior[3]:
        editada.duracion_minutos = editada.servicio.duracion_minutos
        editada.costo_estimado = editada.servicio.precio_base

    try:
        with transaction.atomic():
            editada.save()
    except IntegrityError:
        return error('CONFLICT', 'El horario acaba de ocuparse.', 409)

    cita.refresh_from_db()
    return JsonResponse({'item': cita_dto(cita)})


def cita_detalle(request, cita_id):
    fallo = metodo(request, {'GET', 'PATCH'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo

    cita = citas_views.obtener_citas_permitidas(user).filter(pk=cita_id).first()
    if not cita:
        return error('NOT_FOUND', 'Cita no encontrada.', 404)

    if request.method == 'GET':
        return JsonResponse({'item': cita_dto(cita)})

    if rol_de_usuario(user) not in ROLES_AGENDAR:
        return error('FORBIDDEN', 'No tienes permiso para modificar citas.', 403)
    if not cita_permitida(user, cita):
        return error('FORBIDDEN', 'No puedes modificar esta cita.', 403)

    return cita_reprogramar(request, cita)


# =========================================================
# ESTADO DE CITA
# =========================================================

def cita_estado(request, cita_id):
    fallo = metodo(request, {'PATCH'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo
    if rol_de_usuario(user) not in ROLES_AGENDAR:
        return error('FORBIDDEN', 'No tienes permiso para cambiar estados.', 403)

    cita = citas_views.obtener_citas_permitidas(user).filter(pk=cita_id).first()
    if not cita:
        return error('NOT_FOUND', 'Cita no encontrada.', 404)
    if not cita_permitida(user, cita):
        return error('FORBIDDEN', 'No puedes cambiar el estado de esta cita.', 403)

    data, fallo = body_json(request, {'estado', 'motivo_cancelacion', 'observaciones'})
    if fallo:
        return fallo
    nuevo = data.get('estado')
    if nuevo not in (
        Cita.Estado.PROGRAMADA,
        Cita.Estado.CONFIRMADA,
        Cita.Estado.EN_PROCESO,
        Cita.Estado.FINALIZADA,
        Cita.Estado.CANCELADA,
    ):
        return error('VALIDATION_ERROR', 'Estado no valido.', 400)

    rol = rol_de_usuario(user)

    if nuevo == Cita.Estado.CONFIRMADA:
        if cita.estado != Cita.Estado.PROGRAMADA:
            return error('CONFLICT', 'La cita no esta programada.', 409)
        if rol not in ROLES_GESTION:
            return error('FORBIDDEN', 'Solo administracion o recepcion puede confirmar.', 403)
        if not citas_views.es_fecha_futura(cita):
            return error('CONFLICT', 'No puedes confirmar una cita pasada.', 409)
        cita.estado = Cita.Estado.CONFIRMADA
        cita.save(update_fields=['estado', 'fecha_actualizacion'])

    elif nuevo == Cita.Estado.EN_PROCESO:
        if cita.estado != Cita.Estado.CONFIRMADA:
            return error('CONFLICT', 'Solo una cita confirmada puede iniciar.', 409)
        if rol != 'FISIOTERAPEUTA' or cita.fisioterapeuta.usuario_id != user.perfil.pk:
            return error('FORBIDDEN', 'Solo el fisioterapeuta asignado puede iniciar.', 403)
        cita.estado = Cita.Estado.EN_PROCESO
        cita.save(update_fields=['estado', 'fecha_actualizacion'])

    elif nuevo == Cita.Estado.FINALIZADA:
        if cita.estado != Cita.Estado.EN_PROCESO:
            return error('CONFLICT', 'Solo una cita en proceso puede finalizarse.', 409)
        if rol != 'FISIOTERAPEUTA' or cita.fisioterapeuta.usuario_id != user.perfil.pk:
            return error('FORBIDDEN', 'Solo el fisioterapeuta asignado puede finalizar.', 403)
        cita.estado = Cita.Estado.FINALIZADA
        cita.save(update_fields=['estado', 'fecha_actualizacion'])

    elif nuevo == Cita.Estado.CANCELADA:
        motivo = data.get('motivo_cancelacion') or ''
        if motivo and motivo not in MOTIVOS_CANCELACION:
            return error('VALIDATION_ERROR', 'Motivo de cancelacion no valido.', 400)
        if cita.estado not in (Cita.Estado.PROGRAMADA, Cita.Estado.CONFIRMADA):
            return error('CONFLICT', 'Esta cita no puede cancelarse.', 409)
        detalle = (data.get('observaciones') or '').strip()[:500]
        cita.motivo_cancelacion = MOTIVOS_CANCELACION.get(motivo, motivo)
        if detalle:
            cita.motivo_cancelacion = f"{cita.motivo_cancelacion}. {detalle}"
        cita.estado = Cita.Estado.CANCELADA
        cita.save(update_fields=['motivo_cancelacion', 'estado', 'fecha_actualizacion'])

    else:
        return error('CONFLICT', 'La transicion solicitada no es valida.', 409)

    cita.refresh_from_db()
    return JsonResponse({'item': cita_dto(cita)})


# =========================================================
# CALENDARIO
# =========================================================

COLORES_ESTADO = {
    'PROGRAMADA': '#2563eb',
    'CONFIRMADA': '#059669',
    'EN_PROCESO': '#d97706',
    'FINALIZADA': '#64748b',
    'CANCELADA': '#dc2626',
}


def citas_calendario(request):
    fallo = metodo(request, {'GET'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo

    inicio_texto = request.GET.get('start', '')
    fin_texto = request.GET.get('end', '')
    inicio = parse_date(inicio_texto[:10]) if inicio_texto else None
    fin = parse_date(fin_texto[:10]) if fin_texto else None
    if not inicio or not fin or fin <= inicio or (fin - inicio).days > 62:
        return error('BAD_REQUEST', 'El intervalo solicitado no es valido.', 400)

    citas = citas_views.obtener_citas_permitidas(user).filter(
        fecha__gte=inicio,
        fecha__lt=fin,
    ).order_by('fecha', 'hora', 'pk')

    eventos = []
    for cita in citas:
        inicio_cita = datetime.combine(cita.fecha, cita.hora)
        duracion = cita.duracion_minutos or 60
        fin_cita = inicio_cita + timedelta(minutes=duracion)
        eventos.append({
            'id': str(cita.pk),
            'title': f"{cita.paciente.usuario.usuario.get_full_name().strip() or cita.paciente.usuario.usuario.username} · {cita.servicio.nombre}",
            'start': inicio_cita.isoformat(timespec='minutes'),
            'end': fin_cita.isoformat(timespec='minutes'),
            'url': None,
            'backgroundColor': COLORES_ESTADO.get(cita.estado, '#475569'),
            'borderColor': COLORES_ESTADO.get(cita.estado, '#475569'),
            'textColor': '#ffffff',
            'extendedProps': {
                'estado': cita.get_estado_display(),
                'paciente': cita.paciente.usuario.usuario.get_full_name().strip() or cita.paciente.usuario.usuario.username,
                'fisioterapeuta': cita.fisioterapeuta.usuario.usuario.get_full_name().strip() or cita.fisioterapeuta.usuario.usuario.username,
                'servicio': cita.servicio.nombre,
                'duracion_minutos': duracion,
            },
        })
    return JsonResponse({'items': eventos})


# =========================================================
# DISPONIBILIDAD
# =========================================================

def citas_disponibilidad(request):
    fallo = metodo(request, {'GET'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo
    if rol_de_usuario(user) not in ROLES_AGENDAR:
        return error('FORBIDDEN', 'No tienes permiso para consultar disponibilidad.', 403)

    servicio_id = request.GET.get('servicio_id', request.GET.get('servicio', '')).strip()
    fisio_id = request.GET.get('fisioterapeuta_id', request.GET.get('fisioterapeuta', '')).strip()
    fecha_str = request.GET.get('fecha', '').strip()
    if not (identificador_valido(servicio_id) and identificador_valido(fisio_id) and fecha_str):
        return JsonResponse({'ok': False, 'error': 'Selecciona un servicio, fisioterapeuta y fecha validos.'}, status=400)
    fecha = convertir_fecha(fecha_str)
    if fecha is None:
        return JsonResponse({'ok': False, 'error': 'La fecha no es valida.'}, status=400)
    if fecha < timezone.localdate():
        return JsonResponse({'ok': False, 'error': 'No puedes reservar citas en fechas pasadas.'}, status=400)

    servicio = disponibilidad_views.Servicio.objects.filter(pk=servicio_id, activo=True).first()
    if servicio is None:
        return JsonResponse({'ok': False, 'error': 'El servicio seleccionado no esta disponible.'}, status=404)
    fisioterapeuta = fisioterapeutas_activos().filter(pk=fisio_id).first()
    if fisioterapeuta is None:
        return JsonResponse({'ok': False, 'error': 'El fisioterapeuta seleccionado no esta disponible.'}, status=404)

    horarios = construir_horarios_disponibles(
        fisioterapeuta=fisioterapeuta,
        fecha=fecha,
        duracion_minutos=servicio.duracion_minutos,
    )
    items = [h['hora'] for h in horarios if h['disponible']]
    return JsonResponse({
        'ok': True,
        'items': items,
        'date': fecha.isoformat(),
        'durationMinutes': servicio.duracion_minutos,
        'fisioterapeuta': (fisioterapeuta.usuario.usuario.get_full_name().strip() or fisioterapeuta.usuario.usuario.username),
        'servicio': servicio.nombre,
    })


# =========================================================
# OPCIONES DE AGENDA
# =========================================================

def citas_opciones(request):
    fallo = metodo(request, {'GET'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo
    if rol_de_usuario(user) not in ROLES_AGENDAR:
        return error('FORBIDDEN', 'No tienes permiso para consultar opciones.', 403)

    pacientes = []
    if rol_de_usuario(user) == 'PACIENTE':
        paciente = getattr(user.perfil, 'paciente', None)
        pacientes = [paciente] if paciente else []
    else:
        pacientes = list(
            Paciente.objects.filter(
                activo=True,
                usuario__activo=True,
                usuario__usuario__is_active=True,
            ).order_by('pk')[:100],
        )

    fisioterapeutas = fisioterapeutas_activos().order_by('pk')[:100]
    servicios = Servicio.objects.filter(activo=True).order_by('pk')[:100]
    from .models import MotivoConsulta
    motivos = MotivoConsulta.objects.filter(activo=True).order_by('pk')[:100]

    return JsonResponse({
        'patients': [
            {
                'id': str(p.pk),
                'name': (p.usuario.usuario.get_full_name().strip() or p.usuario.usuario.username),
            }
            for p in pacientes
        ],
        'physiotherapists': [
            {
                'id': str(f.pk),
                'name': (f.usuario.usuario.get_full_name().strip() or f.usuario.usuario.username),
                'especialidad': f.especialidad,
            }
            for f in fisioterapeutas
        ],
        'services': [
            {
                'id': str(s.pk),
                'name': s.nombre,
                'duration': s.duracion_minutos,
                'priceCents': int(s.precio_base * 100),
            }
            for s in servicios
        ],
        'motivos': [
            {'id': str(m.pk), 'name': m.nombre}
            for m in motivos
        ],
    })
