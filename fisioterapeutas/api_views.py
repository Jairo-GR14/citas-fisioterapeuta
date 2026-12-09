"""API JSON de fisioterapeutas y horarios para la integracion React + Vite.

Responsabilidad: Salazar (CRUD backend). Reutiliza formularios, modelos y validaciones
existentes de las aplicaciones fisioterapeutas; no duplica reglas de negocio.

Politica API: recepcionista solo lectura de profesionales; administrador gestiona.
"""

import json

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import JsonResponse
from django.utils import timezone

from administracion.models import RegistroActividad
from administracion.views import asegurar_registro_rol, sincronizar_estado, tiene_citas_pendientes

from citas.models import Cita
from citas.views import MOTIVOS_CANCELACION, ROLES_AGENDAR, ROLES_GESTION

from fisioterapeutas.horarios_views import (
    validar_citas_futuras,
    validar_solapamiento,
)
from fisioterapeutas.models import Fisioterapeuta, HorarioDisponible
from fisioterapeutas.views import GESTION

from usuarios.models import PerfilUsuario

from .forms import EditarFisioterapeutaForm, RegistrarFisioterapeutaForm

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


def audit(actor, accion, descripcion, modulo='fisioterapeutas_api'):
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

def _nombre_completo(usuario):
    return usuario.get_full_name().strip() or usuario.username


def fisioterapeuta_dto(fisioterapeuta, con_contacto=False):
    usuario = fisioterapeuta.usuario.usuario
    dto = {
        'id': str(fisioterapeuta.pk),
        'nombre': usuario.first_name,
        'apellidos': usuario.last_name,
        'displayName': _nombre_completo(usuario),
        'especialidad': fisioterapeuta.especialidad,
        'cedula_profesional': fisioterapeuta.cedula_profesional,
        'descripcion': fisioterapeuta.descripcion,
        'activo': fisioterapeuta.activo,
        'fecha_registro': fisioterapeuta.fecha_registro.isoformat() if fisioterapeuta.fecha_registro else None,
    }
    if con_contacto:
        dto['contacto'] = {
            'email': usuario.email,
            'telefono': fisioterapeuta.usuario.telefono,
        }
    return dto


def profesional_activo(fisioterapeuta):
    return (
        fisioterapeuta.activo
        and fisioterapeuta.usuario.activo
        and fisioterapeuta.usuario.usuario.is_active
    )


def profesional_permitido(user, fisioterapeuta):
    rol = rol_de_usuario(user)
    if rol in ('ADMINISTRADOR', 'RECEPCIONISTA'):
        return True
    if rol == 'FISIOTERAPEUTA':
        return fisioterapeuta.usuario_id == user.perfil.pk
    if rol == 'PACIENTE':
        return profesional_activo(fisioterapeuta)
    return False


# =========================================================
# LISTAR FISIOTERAPEUTAS
# =========================================================

CAMPOS_BUSQUEDA_FISIOTERAPEUTAS = {'buscar'}


def fisioterapeutas_listar(request, user):
    rol = rol_de_usuario(user)
    profesionales = Fisioterapeuta.objects.select_related('usuario__usuario').all()
    if rol != 'ADMINISTRADOR':
        profesionales = profesionales.filter(
            activo=True,
            usuario__activo=True,
            usuario__usuario__is_active=True,
        )

    buscar = request.GET.get('buscar', '').strip()
    if buscar:
        profesionales = profesionales.filter(
            Q(usuario__usuario__first_name__icontains=buscar)
            | Q(usuario__usuario__last_name__icontains=buscar)
            | Q(especialidad__icontains=buscar)
            | Q(cedula_profesional__icontains=buscar),
        )

    items = [
        fisioterapeuta_dto(
            p,
            con_contacto=rol in ('ADMINISTRADOR', 'RECEPCIONISTA'),
        )
        for p in profesionales.order_by('usuario__usuario__first_name', 'pk')
    ]
    return JsonResponse({'items': items})


# =========================================================
# COLECCION FISIOTERAPEUTAS (GET / POST)
# =========================================================

CAMPOS_ALTA_FISIOTERAPEUTA = {
    'username', 'password1', 'password2', 'nombre', 'apellidos', 'email',
    'telefono', 'especialidad', 'cedula_profesional', 'descripcion',
}


def fisioterapeutas_crear(request, user):
    if rol_de_usuario(user) != 'ADMINISTRADOR':
        return error('FORBIDDEN', 'Solo el administrador puede registrar fisioterapeutas.', 403)

    data, fallo = body_json(request, CAMPOS_ALTA_FISIOTERAPEUTA)
    if fallo:
        return fallo

    if not isinstance(data.get('cedula_profesional'), str) or not data['cedula_profesional'].strip():
        return error('VALIDATION_ERROR', 'La cédula profesional es obligatoria.', 400)

    formulario = RegistrarFisioterapeutaForm(
        data=data,
        usuario_actual=None,
        fisioterapeuta_actual=None,
    )
    if not formulario.is_valid():
        return error('VALIDATION_ERROR', 'Datos del fisioterapeuta invalidos.', 400)
    datos = formulario.cleaned_data

    try:
        with transaction.atomic():
            usuario = User.objects.create_user(
                username=datos['username'],
                password=datos['password1'],
                first_name=datos['nombre'],
                last_name=datos['apellidos'],
                email=datos['email'],
            )
            perfil = PerfilUsuario.objects.create(
                usuario=usuario,
                rol=PerfilUsuario.Rol.FISIOTERAPEUTA,
                telefono=datos.get('telefono') or '',
            )
            profesional = Fisioterapeuta.objects.create(
                usuario=perfil,
                especialidad=datos.get('especialidad') or '',
                cedula_profesional=datos.get('cedula_profesional') or '',
                descripcion=datos.get('descripcion') or '',
            )
            asegurar_registro_rol(perfil)
            audit(user, 'CREAR_FISIOTERAPEUTA_API', f'Se creo el fisioterapeuta {profesional.pk}.', modulo='fisioterapeutas_api')
    except (IntegrityError, ValueError):
        return error('CONFLICT', 'No fue posible crear el fisioterapeuta; verifica datos duplicados.', 409)

    return JsonResponse({'item': fisioterapeuta_dto(profesional)}, status=201)


def fisioterapeutas_collection(request):
    fallo = metodo(request, {'GET', 'POST'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo
    if request.method == 'GET':
        return fisioterapeutas_listar(request, user)
    return fisioterapeutas_crear(request, user)


# =========================================================
# DETALLE / EDICION FISIOTERAPEUTA (GET / PATCH)
# =========================================================

CAMPOS_EDICION_FISIOTERAPEUTA = {
    'nombre', 'apellidos', 'email', 'telefono', 'especialidad',
    'cedula_profesional', 'descripcion',
}


def fisioterapeutas_editar(request, fisioterapeuta_id, fisioterapeuta, user):
    if rol_de_usuario(user) != 'ADMINISTRADOR':
        return error('FORBIDDEN', 'Solo el administrador puede editar fisioterapeutas.', 403)

    data, fallo = body_json(request, CAMPOS_EDICION_FISIOTERAPEUTA)
    if fallo:
        return fallo

    if 'cedula_profesional' in data and (not isinstance(data['cedula_profesional'], str) or not data['cedula_profesional'].strip()):
        return error('VALIDATION_ERROR', 'La cédula profesional es obligatoria.', 400)

    usuario = fisioterapeuta.usuario.usuario
    datos_completos = {
        'nombre': data['nombre'] if 'nombre' in data else usuario.first_name,
        'apellidos': data['apellidos'] if 'apellidos' in data else usuario.last_name,
        'email': data['email'] if 'email' in data else usuario.email,
        'telefono': data.get('telefono', fisioterapeuta.usuario.telefono),
        'especialidad': data.get('especialidad', fisioterapeuta.especialidad),
        'cedula_profesional': data.get('cedula_profesional', fisioterapeuta.cedula_profesional),
        'descripcion': data.get('descripcion', fisioterapeuta.descripcion),
    }

    formulario = EditarFisioterapeutaForm(
        data=datos_completos,
        usuario_actual=usuario,
        fisioterapeuta_actual=fisioterapeuta,
    )
    if not formulario.is_valid():
        return error('VALIDATION_ERROR', 'Datos del fisioterapeuta invalidos.', 400)
    datos = formulario.cleaned_data

    usuario.first_name = datos['nombre']
    usuario.last_name = datos['apellidos']
    usuario.email = datos['email']
    usuario.save(update_fields=['first_name', 'last_name', 'email'])

    fisioterapeuta.usuario.telefono = datos.get('telefono') or ''
    fisioterapeuta.usuario.save(update_fields=['telefono', 'fecha_actualizacion'])

    fisioterapeuta.especialidad = datos.get('especialidad') or ''
    fisioterapeuta.cedula_profesional = datos.get('cedula_profesional') or ''
    fisioterapeuta.descripcion = datos.get('descripcion') or ''
    fisioterapeuta.save()

    return JsonResponse({'item': fisioterapeuta_dto(fisioterapeuta)})


def fisioterapeuta_detalle(request, fisioterapeuta_id):
    fallo = metodo(request, {'GET', 'PATCH'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo

    fisioterapeuta = Fisioterapeuta.objects.select_related('usuario__usuario').filter(pk=fisioterapeuta_id).first()
    if not fisioterapeuta or not profesional_permitido(user, fisioterapeuta):
        return error('NOT_FOUND', 'Fisioterapeuta no encontrada.', 404)

    if request.method == 'GET':
        con_contacto = (
            rol_de_usuario(user) in ('ADMINISTRADOR', 'RECEPCIONISTA')
            or (rol_de_usuario(user) == 'FISIOTERAPEUTA' and fisioterapeuta.usuario_id == user.perfil.pk)
        )
        return JsonResponse({'item': fisioterapeuta_dto(fisioterapeuta, con_contacto=con_contacto)})

    return fisioterapeutas_editar(request, fisioterapeuta_id, fisioterapeuta, user)


# =========================================================
# ESTADO FISIOTERAPEUTA
# =========================================================

def fisioterapeuta_estado(request, fisioterapeuta_id):
    fallo = metodo(request, {'PATCH'})
    if fallo:
        return fallo
    actor, fallo = identidad(request, admin=True)
    if fallo:
        return fallo

    data, fallo = body_json(request, {'activo'})
    if fallo:
        return fallo
    if set(data) != {'activo'} or not isinstance(data['activo'], bool):
        return error('VALIDATION_ERROR', 'activo debe ser booleano.', 400)

    with transaction.atomic():
        profesional = Fisioterapeuta.objects.select_for_update().select_related('usuario__usuario').filter(pk=fisioterapeuta_id).first()
        if not profesional:
            return error('NOT_FOUND', 'Fisioterapeuta no encontrada.', 404)
        activar = data['activo']
        if not activar and tiene_citas_pendientes(profesional.usuario):
            return error('CONFLICT', 'No se puede desactivar: tiene citas activas o futuras.', 409)
        sincronizar_estado(profesional.usuario.usuario, activar)

    profesional_actualizado = Fisioterapeuta.objects.select_related('usuario__usuario').get(pk=profesional.pk)
    audit(actor, 'ESTADO_FISIOTERAPEUTA_API', f'Status del fisioterapeuta {profesional.pk} actualizado.', modulo='fisioterapeutas_api')
    return JsonResponse({'item': fisioterapeuta_dto(profesional_actualizado)})


# =========================================================
# HORARIOS DISPONIBLES
# =========================================================

def horario_dto(horario):
    return {
        'id': str(horario.pk),
        'fisioterapeuta': str(horario.fisioterapeuta_id),
        'dia_semana': horario.dia_semana,
        'hora_inicio': horario.hora_inicio.strftime('%H:%M'),
        'hora_fin': horario.hora_fin.strftime('%H:%M'),
        'activo': horario.activo,
    }


def horarios_collection(request, fisioterapeuta_id):
    if request.method == 'GET':
        return horarios_list(request, fisioterapeuta_id)
    if request.method == 'POST':
        return horarios_create(request, fisioterapeuta_id)
    return metodo(request, {'GET', 'POST'})


def horarios_list(request, fisioterapeuta_id):
    fallo = metodo(request, {'GET'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo

    rol = rol_de_usuario(user)
    profesional = Fisioterapeuta.objects.filter(pk=fisioterapeuta_id).first()
    if not profesional or not profesional_permitido(user, profesional):
        return error('NOT_FOUND', 'Fisioterapeuta no encontrada.', 404)

    horarios = HorarioDisponible.objects.filter(
        fisioterapeuta=profesional,
        activo=True,
    ).order_by('dia_semana', 'hora_inicio')

    items = [horario_dto(h) for h in horarios]
    return JsonResponse({'items': items})


def horarios_create(request, fisioterapeuta_id):
    fallo = metodo(request, {'POST'})
    if fallo:
        return fallo
    actor, fallo = identidad(request, admin=True)
    if fallo:
        return fallo
    if rol_de_usuario(actor) not in GESTION:
        return error('FORBIDDEN', 'Solo administracion o recepcion pueden gestionar horarios.', 403)

    data, fallo = body_json(
        request,
        {'dia_semana', 'hora_inicio', 'hora_fin', 'activo'},
    )
    if fallo:
        return fallo

    profesional = Fisioterapeuta.objects.filter(pk=fisioterapeuta_id).first()
    if not profesional:
        return error('NOT_FOUND', 'Fisioterapeuta no encontrada.', 404)

    from fisioterapeutas.horarios_forms import HorarioDisponibleForm

    formulario = HorarioDisponibleForm(
        data=data,
        fisioterapeuta=profesional,
        initial={'activo': True},
    )
    if not formulario.is_valid():
        errores = formulario.errors.as_text().lower()
        if 'traslapa' in errores or 'solapa' in errores:
            return error('CONFLICT', 'El horario se traslapa con otro horario activo.', 409)
        return error('VALIDATION_ERROR', 'Datos del horario invalidos.', 400)

    horario = formulario.save(commit=False)
    horario.fisioterapeuta = profesional
    try:
        with transaction.atomic():
            validar_solapamiento(profesional, horario)
            horario.save()
    except ValidationError as exc:
        return error('CONFLICT', '; '.join(exc.messages), 409)

    return JsonResponse({'item': horario_dto(horario)}, status=201)


def horarios_update(request, fisioterapeuta_id, horario_id):
    fallo = metodo(request, {'PATCH'})
    if fallo:
        return fallo
    actor, fallo = identidad(request, admin=True)
    if fallo:
        return fallo
    if rol_de_usuario(actor) not in GESTION:
        return error('FORBIDDEN', 'Solo administracion o recepcion pueden gestionar horarios.', 403)

    data, fallo = body_json(
        request,
        {'dia_semana', 'hora_inicio', 'hora_fin', 'activo'},
    )
    if fallo:
        return fallo

    profesional = Fisioterapeuta.objects.filter(pk=fisioterapeuta_id).first()
    horario = None
    if profesional:
        horario = HorarioDisponible.objects.select_related('fisioterapeuta').filter(pk=horario_id, fisioterapeuta=profesional).first()
    if not profesional or not horario:
        return error('NOT_FOUND', 'Horario no encontrado.', 404)

    from fisioterapeutas.horarios_forms import HorarioDisponibleForm

    datos = {
        'dia_semana': data.get('dia_semana', horario.dia_semana),
        'hora_inicio': data.get('hora_inicio', horario.hora_inicio.strftime('%H:%M')),
        'hora_fin': data.get('hora_fin', horario.hora_fin.strftime('%H:%M')),
        'activo': data.get('activo', horario.activo),
    }

    formulario = HorarioDisponibleForm(data=datos, instance=horario, fisioterapeuta=profesional)
    if not formulario.is_valid():
        return error('VALIDATION_ERROR', 'Datos del horario invalidos.', 400)
    actualizado = formulario.save(commit=False)
    try:
        with transaction.atomic():
            validar_solapamiento(profesional, actualizado, horario.pk)
            validar_citas_futuras(profesional, actualizado, horario.pk)
            actualizado.save()
    except ValidationError as exc:
        return error('CONFLICT', '; '.join(exc.messages), 409)

    return JsonResponse({'item': horario_dto(actualizado)})


def horario_estado(request, fisioterapeuta_id, horario_id):
    fallo = metodo(request, {'PATCH'})
    if fallo:
        return fallo
    actor, fallo = identidad(request, admin=True)
    if fallo:
        return fallo
    if rol_de_usuario(actor) not in GESTION:
        return error('FORBIDDEN', 'Solo administracion o recepcion pueden gestionar horarios.', 403)

    data, fallo = body_json(request, {'activo'})
    if fallo:
        return fallo
    if set(data) != {'activo'} or not isinstance(data['activo'], bool):
        return error('VALIDATION_ERROR', 'activo debe ser booleano.', 400)

    profesional = Fisioterapeuta.objects.select_for_update().select_related('usuario__usuario').filter(pk=fisioterapeuta_id).first()
    horario = None
    if profesional:
        horario = HorarioDisponible.objects.select_related('fisioterapeuta').select_for_update().filter(pk=horario_id, fisioterapeuta=profesional).first()
    if not profesional or not horario:
        return error('NOT_FOUND', 'Horario no encontrado.', 404)

    with transaction.atomic():
        nuevo_estado = data['activo']
        horario.activo = nuevo_estado
        if nuevo_estado and not profesional_activo(profesional):
            return error('VALIDATION_ERROR', 'No puedes activar horarios de un fisioterapeuta inactivo.', 400)
        try:
            validar_solapamiento(profesional, horario, horario.pk)
            validar_citas_futuras(profesional, horario, horario.pk)
        except ValidationError as exc:
            return error('CONFLICT', '; '.join(exc.messages), 409)
        horario.save(update_fields=['activo'])

    return JsonResponse({'item': horario_dto(horario)})
