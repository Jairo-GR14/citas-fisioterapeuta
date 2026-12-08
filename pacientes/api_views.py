"""API JSON de pacientes para la integracion React + Vite.

Responsabilidad: Salazar (CRUD backend). Reutiliza los formularios y modelos
existentes de la aplicacion; no duplica reglas de negocio.

Conserva sesiones con cookies y proteccion CSRF. No expone antecedentes medicos
hasta que exista la politica clinica explicitamente autorizada.
"""

import json

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models import Q, Value
from django.db.models.functions import Concat
from django.http import JsonResponse
from django.utils import timezone

from administracion.models import RegistroActividad
from administracion.views import (
    asegurar_registro_rol,
    sincronizar_estado,
    tiene_citas_pendientes,
)

from citas.models import Cita

from usuarios.models import PerfilUsuario

from .forms import EditarPacienteForm, RegistrarPacienteForm
from .models import Paciente

User = get_user_model()

GESTION = ('ADMINISTRADOR', 'RECEPCIONISTA')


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


def audit(actor, accion, descripcion, modulo='pacientes_api'):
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

def paciente_dto(paciente):
    usuario = paciente.usuario.usuario
    perfil = paciente.usuario
    return {
        'id': str(paciente.pk),
        'nombre': usuario.first_name,
        'apellidos': usuario.last_name,
        'displayName': usuario.get_full_name().strip() or usuario.username,
        'username': usuario.username,
        'email': usuario.email,
        'telefono': perfil.telefono,
        'activo': paciente.activo,
        'fecha_nacimiento': (
            paciente.fecha_nacimiento.isoformat()
            if paciente.fecha_nacimiento else None
        ),
        'direccion': paciente.direccion,
        'contacto_emergencia': paciente.contacto_emergencia,
        'telefono_emergencia': paciente.telefono_emergencia,
    }


def pacientes_permitido(user, paciente):
    rol = rol_de_usuario(user)
    if rol in GESTION:
        return True
    if rol == 'FISIOTERAPEUTA':
        return Paciente.objects.filter(
            pk=paciente.pk,
            citas__fisioterapeuta__usuario=user.perfil,
        ).exists()
    if rol == 'PACIENTE':
        return paciente.usuario_id == user.perfil.pk
    return False


# =========================================================
# LISTAR PACIENTES
# =========================================================

CAMPOS_LISTAR = {'buscar'}


def pacientes_listar(request, user):
    rol = rol_de_usuario(user)
    pacientes = Paciente.objects.select_related('usuario__usuario').all()

    if rol == 'FISIOTERAPEUTA':
        pacientes = pacientes.filter(citas__fisioterapeuta__usuario=user.perfil).distinct()
    elif rol == 'PACIENTE':
        pacientes = pacientes.filter(usuario=user.perfil)

    buscar = request.GET.get('buscar', '').strip()
    if buscar:
        pacientes = pacientes.alias(
            nombre_completo_busqueda=Concat(
                'usuario__usuario__first_name', Value(' '), 'usuario__usuario__last_name',
            ),
        ).filter(
            Q(nombre_completo_busqueda__icontains=' '.join(buscar.split()))
            | Q(usuario__usuario__first_name__icontains=buscar)
            | Q(usuario__usuario__last_name__icontains=buscar)
            | Q(usuario__usuario__username__icontains=buscar)
            | Q(usuario__usuario__email__icontains=buscar)
            | Q(usuario__telefono__icontains=buscar),
        )

    items = [
        paciente_dto(p)
        for p in pacientes.order_by('usuario__usuario__first_name', 'pk')
    ]
    return JsonResponse({'items': items})


# =========================================================
# CREAR PACIENTE
# =========================================================

CAMPOS_ALTA = {
    'username', 'password1', 'password2', 'nombre', 'apellidos', 'email',
    'telefono', 'fecha_nacimiento', 'direccion', 'contacto_emergencia',
    'telefono_emergencia', 'antecedentes_medicos',
}


def pacientes_crear(request, user):
    rol = rol_de_usuario(user)
    if rol not in GESTION:
        return error('FORBIDDEN', 'Solo administracion o recepcion tienen permiso para registrar pacientes.', 403)

    data, fallo = body_json(request, CAMPOS_ALTA)
    if fallo:
        return fallo

    if data.get('antecedentes_medicos') is not None:
        return error('POLICY_REQUIRED', 'La politica de antecedentes medicos exige autorizacion explicita.', 403)

    username = str(data.get('username') or '').strip()
    email = str(data.get('email') or '').strip().lower()
    if username and User.objects.filter(username__iexact=username).exists():
        return error('CONFLICT', 'El nombre de usuario ya esta registrado.', 409)
    if email and User.objects.filter(email__iexact=email).exists():
        return error('CONFLICT', 'El correo ya esta registrado.', 409)

    formulario = RegistrarPacienteForm(
        data=data,
        usuario_actual=None,
        incluir_antecedentes=False,
    )
    if not formulario.is_valid():
        return error('VALIDATION_ERROR', 'Datos del paciente invalidos.', 400)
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
                rol=PerfilUsuario.Rol.PACIENTE,
                telefono=datos.get('telefono') or '',
            )
            paciente = Paciente.objects.create(
                usuario=perfil,
                fecha_nacimiento=datos.get('fecha_nacimiento'),
                direccion=datos.get('direccion') or '',
                contacto_emergencia=datos.get('contacto_emergencia') or '',
                telefono_emergencia=datos.get('telefono_emergencia') or '',
            )
            asegurar_registro_rol(perfil)
            audit(user, 'CREAR_PACIENTE_API', f'Se creo el paciente {paciente.pk}.', modulo='pacientes_api')
    except (IntegrityError, ValueError):
        return error('CONFLICT', 'No fue posible crear el paciente; verifica datos duplicados.', 409)

    return JsonResponse({'item': paciente_dto(paciente)}, status=201)


# =========================================================
# COLECCION PACIENTES (GET / POST)
# =========================================================

def pacientes_collection(request):
    fallo = metodo(request, {'GET', 'POST'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo
    if request.method == 'GET':
        return pacientes_listar(request, user)
    return pacientes_crear(request, user)


# =========================================================
# DETALLE / EDICION PACIENTE (GET / PATCH)
# =========================================================

CAMPOS_EDICION = {
    'nombre', 'apellidos', 'email', 'telefono', 'fecha_nacimiento',
    'direccion', 'contacto_emergencia', 'telefono_emergencia', 'antecedentes_medicos',
}


def pacientes_editar(request, paciente_id, paciente, user):
    rol = rol_de_usuario(user)
    if rol not in GESTION:
        return error('FORBIDDEN', 'No tienes permiso para editar pacientes.', 403)

    data, fallo = body_json(request, CAMPOS_EDICION)
    if fallo:
        return fallo

    if data.get('antecedentes_medicos') is not None:
        return error('POLICY_REQUIRED', 'La politica de antecedentes medicos exige autorizacion explicita.', 403)

    usuario_actual = paciente.usuario.usuario
    datos_completos = {
        'nombre': data['nombre'] if 'nombre' in data else usuario_actual.first_name,
        'apellidos': data['apellidos'] if 'apellidos' in data else usuario_actual.last_name,
        'email': data['email'] if 'email' in data else usuario_actual.email,
        'telefono': data.get('telefono', paciente.usuario.telefono),
        'fecha_nacimiento': data['fecha_nacimiento'] if 'fecha_nacimiento' in data else paciente.fecha_nacimiento,
        'direccion': data.get('direccion', paciente.direccion),
        'contacto_emergencia': data.get('contacto_emergencia', paciente.contacto_emergencia),
        'telefono_emergencia': data.get('telefono_emergencia', paciente.telefono_emergencia),
    }

    formulario = EditarPacienteForm(
        data=datos_completos,
        usuario_actual=usuario_actual,
        incluir_antecedentes=False,
    )
    if not formulario.is_valid():
        return error('VALIDATION_ERROR', 'Datos del paciente invalidos.', 400)
    datos = formulario.cleaned_data

    usuario = paciente.usuario.usuario
    usuario.first_name = datos['nombre']
    usuario.last_name = datos['apellidos']
    usuario.email = datos['email']
    usuario.save(update_fields=['first_name', 'last_name', 'email'])

    paciente.usuario.telefono = datos.get('telefono') or ''
    paciente.usuario.save(update_fields=['telefono', 'fecha_actualizacion'])

    paciente.fecha_nacimiento = datos.get('fecha_nacimiento')
    paciente.direccion = datos.get('direccion') or ''
    paciente.contacto_emergencia = datos.get('contacto_emergencia') or ''
    paciente.telefono_emergencia = datos.get('telefono_emergencia') or ''
    paciente.save()

    return JsonResponse({'item': paciente_dto(paciente)})


def pacientes_detalle(request, paciente_id):
    fallo = metodo(request, {'GET', 'PATCH'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo
    if rol_de_usuario(user) is None:
        return error('FORBIDDEN', 'Perfil no disponible.', 403)

    paciente = Paciente.objects.select_related('usuario__usuario').filter(pk=paciente_id).first()
    if not paciente or not pacientes_permitido(user, paciente):
        return error('NOT_FOUND', 'Paciente no encontrado.', 404)

    if request.method == 'GET':
        return JsonResponse({'item': paciente_dto(paciente)})

    return pacientes_editar(request, paciente_id, paciente, user)


# =========================================================
# ESTADO PACIENTE
# =========================================================

def pacientes_estado(request, paciente_id):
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
        paciente = Paciente.objects.select_for_update().filter(pk=paciente_id).first()
        if not paciente:
            return error('NOT_FOUND', 'Paciente no encontrado.', 404)
        activar = data['activo']
        if not activar and tiene_citas_pendientes(paciente.usuario):
            return error('CONFLICT', 'No se puede desactivar: tiene citas activas o futuras.', 409)
        sincronizar_estado(paciente.usuario.usuario, activar)

    paciente_actualizado = Paciente.objects.select_related('usuario__usuario').get(pk=paciente.pk)
    audit(actor, 'ESTADO_PACIENTE_API', f'Status del paciente {paciente.pk} actualizado.', modulo='pacientes_api')
    return JsonResponse({'item': paciente_dto(paciente_actualizado)})
