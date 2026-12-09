"""Capa JSON para reutilizar la identidad Django en React.

Mantiene sesiones con cookies y protección CSRF. No sustituye los formularios
existentes ni expone datos médicos o contraseñas.
"""
import json

from django.contrib.auth import authenticate, get_user_model, login, logout, update_session_auth_hash
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.validators import UnicodeUsernameValidator
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.csrf import ensure_csrf_cookie

from administracion.views import asegurar_registro_rol, sincronizar_estado, tiene_citas_pendientes
from administracion.models import RegistroActividad
from fisioterapeutas.models import Fisioterapeuta
from .models import PerfilUsuario

User = get_user_model()
ROLES = set(PerfilUsuario.Rol.values)
CAMPOS_USUARIO = {'username', 'first_name', 'last_name', 'email', 'telefono', 'rol', 'password', 'cedula_profesional'}
CAMPOS_EDITABLES = {'first_name', 'last_name', 'email', 'telefono', 'rol'}


def error(codigo, mensaje, status):
    return JsonResponse({'error': {'code': codigo, 'message': mensaje}}, status=status)


def metodo(request, permitidos):
    if request.method not in permitidos:
        response = error('METHOD_NOT_ALLOWED', 'Método no permitido.', 405)
        response['Allow'] = ', '.join(permitidos)
        return response
    return None


def body_json(request, permitidos):
    if request.content_type != 'application/json' or len(request.body) > 16384:
        return None, error('BAD_REQUEST', 'Se requiere JSON válido de tamaño limitado.', 400)
    try:
        data = json.loads(request.body.decode('utf-8'))
    except (ValueError, UnicodeDecodeError):
        return None, error('BAD_REQUEST', 'JSON inválido.', 400)
    if not isinstance(data, dict) or set(data) - permitidos:
        return None, error('VALIDATION_ERROR', 'Campos no permitidos.', 400)
    return data, None


def identidad(request, admin=False):
    user = request.user
    if not user.is_authenticated:
        return None, error('UNAUTHENTICATED', 'Se requiere iniciar sesión.', 401)
    if not user.is_active:
        return None, error('FORBIDDEN', 'Cuenta inactiva.', 403)
    perfil = getattr(user, 'perfil', None)
    if (perfil is None and not user.is_superuser) or (perfil is not None and not perfil.activo):
        return None, error('FORBIDDEN', 'Perfil no disponible.', 403)
    if admin and not (user.is_superuser or (perfil and perfil.rol == PerfilUsuario.Rol.ADMINISTRADOR)):
        return None, error('FORBIDDEN', 'Acceso exclusivo del administrador.', 403)
    return user, None


def dto(user):
    perfil = getattr(user, 'perfil', None)
    role = 'ADMINISTRADOR' if user.is_superuser else (perfil.rol if perfil else None)
    patient = getattr(perfil, 'paciente', None) if perfil else None
    physio = getattr(perfil, 'fisioterapeuta', None) if perfil else None
    return {
        'id': user.pk, 'username': user.username,
        'first_name': user.first_name, 'last_name': user.last_name,
        'displayName': user.get_full_name().strip() or user.username,
        'email': user.email, 'role': role, 'rol': role,
        'patientId': str(patient.pk) if patient else None,
        'physiotherapistId': str(physio.pk) if physio else None,
        'telefono': perfil.telefono if perfil else '',
        'activo': bool(user.is_active and (perfil is None or perfil.activo)),
    }


def audit(actor, accion, descripcion):
    perfil = getattr(actor, 'perfil', None)
    RegistroActividad.objects.create(usuario=perfil, accion=accion,
                                    descripcion=descripcion, modulo='usuarios_api')


def validar_texto(valor, campo, maximo, requerido=True):
    if not isinstance(valor, str):
        return None, f'{campo} debe ser texto.'
    valor = valor.strip()
    if (requerido and not valor) or len(valor) > maximo:
        return None, f'{campo} debe tener entre {1 if requerido else 0} y {maximo} caracteres.'
    return valor, None


def validar_campos(data, existente=None):
    resultado = {}
    for clave, maximo in [('first_name', 150), ('last_name', 150), ('email', 254)]:
        if existente is None or clave in data:
            valor, fallo = validar_texto(data.get(clave), clave, maximo)
            if fallo:
                return None, fallo
            resultado[clave] = valor.lower() if clave == 'email' else valor
    if 'email' in resultado:
        try:
            validate_email(resultado['email'])
        except ValidationError:
            return None, 'Correo electrónico no válido.'
        duplicado = User.objects.filter(email__iexact=resultado['email'])
        if existente:
            duplicado = duplicado.exclude(pk=existente.pk)
        if duplicado.exists():
            return None, 'El correo ya está registrado.'
    if existente is None or 'telefono' in data:
        telefono, fallo = validar_texto(data.get('telefono', ''), 'telefono', 20, requerido=False)
        if fallo:
            return None, fallo
        resultado['telefono'] = telefono
    if existente is None or 'rol' in data:
        if data.get('rol') not in ROLES:
            return None, 'Rol no válido.'
        resultado['rol'] = data['rol']
    if existente is None:
        usuario, fallo = validar_texto(data.get('username'), 'username', 150)
        if fallo:
            return None, fallo
        try:
            UnicodeUsernameValidator()(usuario)
        except ValidationError:
            return None, 'Nombre de usuario no válido.'
        if User.objects.filter(username__iexact=usuario).exists():
            return None, 'El nombre de usuario ya está registrado.'
        resultado['username'] = usuario
        temporal = User(username=usuario, email=resultado['email'],
                        first_name=resultado['first_name'], last_name=resultado['last_name'])
        password = data.get('password')
        if not isinstance(password, str) or len(password) > 256:
            return None, 'Contraseña no válida.'
        try:
            validate_password(password, user=temporal)
        except ValidationError as ex:
            return None, 'Contraseña no válida: ' + ' '.join(ex.messages)
        resultado['password'] = password
    return resultado, None


@ensure_csrf_cookie
def csrf_token(request):
    fallo = metodo(request, {'GET'})
    if fallo:
        return fallo
    return JsonResponse({'csrfToken': get_token(request)})


def sign_in(request):
    fallo = metodo(request, {'POST'})
    if fallo:
        return fallo
    data, fallo = body_json(request, {'username', 'password'})
    if fallo:
        return fallo
    usuario = data.get('username')
    password = data.get('password')
    if not isinstance(usuario, str) or not isinstance(password, str) or len(usuario) > 150:
        return error('INVALID_CREDENTIALS', 'Credenciales inválidas.', 401)
    user = authenticate(request, username=usuario.strip(), password=password)
    if not user or not user.is_active:
        return error('INVALID_CREDENTIALS', 'Credenciales inválidas.', 401)
    perfil = getattr(user, 'perfil', None)
    if (perfil is None and not user.is_superuser) or (perfil is not None and not perfil.activo):
        return error('INVALID_CREDENTIALS', 'Credenciales inválidas.', 401)
    login(request, user)
    return JsonResponse({'user': dto(user), 'csrfToken': get_token(request)})


def sign_out(request):
    fallo = metodo(request, {'POST'})
    if fallo:
        return fallo
    logout(request)
    return JsonResponse({'ok': True})


def current_user(request):
    fallo = metodo(request, {'GET'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo
    return JsonResponse({'user': dto(user)})


def change_password(request):
    fallo = metodo(request, {'POST'})
    if fallo:
        return fallo
    user, fallo = identidad(request)
    if fallo:
        return fallo
    data, fallo = body_json(request, {'current_password', 'new_password'})
    if fallo:
        return fallo
    anterior, nueva = data.get('current_password'), data.get('new_password')
    if not isinstance(anterior, str) or not isinstance(nueva, str) or len(nueva) > 256:
        return error('VALIDATION_ERROR', 'Contraseña no válida.', 400)
    if not user.check_password(anterior):
        return error('VALIDATION_ERROR', 'Contraseña actual incorrecta.', 400)
    try:
        validate_password(nueva, user=user)
    except ValidationError as ex:
        return error('VALIDATION_ERROR', ' '.join(ex.messages), 400)
    user.set_password(nueva)
    user.save(update_fields=['password'])
    update_session_auth_hash(request, user)
    return JsonResponse({'ok': True, 'csrfToken': get_token(request)})


def users_collection(request):
    fallo = metodo(request, {'GET', 'POST'})
    if fallo:
        return fallo
    actor, fallo = identidad(request, admin=True)
    if fallo:
        return fallo
    if request.method == 'GET':
        usuarios = User.objects.select_related('perfil').order_by('pk')[:100]
        return JsonResponse({'items': [dto(u) for u in usuarios], 'limit': 100})
    data, fallo = body_json(request, CAMPOS_USUARIO)
    if fallo:
        return fallo
    valores, fallo = validar_campos(data)
    if fallo:
        return error('VALIDATION_ERROR', fallo, 400)
    cedula = None
    if valores['rol'] == PerfilUsuario.Rol.FISIOTERAPEUTA:
        cedula, fallo = validar_texto(data.get('cedula_profesional'), 'cedula_profesional', 50)
        if fallo or '\x00' in cedula:
            return error('VALIDATION_ERROR', 'La cédula profesional es obligatoria y debe tener hasta 50 caracteres válidos.', 400)
        if Fisioterapeuta.objects.filter(cedula_profesional__iexact=cedula).exists():
            return error('CONFLICT', 'Esta cédula ya está registrada.', 409)
    elif 'cedula_profesional' in data:
        return error('VALIDATION_ERROR', 'La cédula solo corresponde al rol Fisioterapeuta.', 400)
    try:
        with transaction.atomic():
            user = User.objects.create_user(
                username=valores['username'], email=valores['email'],
                first_name=valores['first_name'], last_name=valores['last_name'],
                password=valores['password'],
            )
            perfil = PerfilUsuario.objects.create(
                usuario=user, rol=valores['rol'], telefono=valores['telefono'],
            )
            if cedula is not None:
                Fisioterapeuta.objects.create(usuario=perfil, cedula_profesional=cedula)
            else:
                asegurar_registro_rol(perfil)
            audit(actor, 'CREAR_USUARIO_API', f'Se creó {user.username} con rol {perfil.rol}.')
    except (IntegrityError, ValueError):
        return error('CONFLICT', 'No fue posible crear la cuenta; verifica datos duplicados.', 409)
    return JsonResponse({'user': dto(user)}, status=201)


def user_detail(request, user_id):
    fallo = metodo(request, {'GET', 'PATCH'})
    if fallo:
        return fallo
    actor, fallo = identidad(request, admin=True)
    if fallo:
        return fallo
    if request.method == 'GET':
        usuario = User.objects.select_related('perfil').filter(pk=user_id).first()
        if not usuario:
            return error('NOT_FOUND', 'Usuario no encontrado.', 404)
        return JsonResponse({'user': dto(usuario)})
    data, fallo = body_json(request, CAMPOS_EDITABLES)
    if fallo:
        return fallo
    try:
        with transaction.atomic():
            usuario = User.objects.select_for_update().filter(pk=user_id).first()
            if not usuario:
                return error('NOT_FOUND', 'Usuario no encontrado.', 404)
            if usuario.is_superuser:
                return error('FORBIDDEN', 'No se permite modificar superusuarios.', 403)
            perfil = PerfilUsuario.objects.select_for_update().filter(usuario=usuario).first()
            valores, fallo = validar_campos(data, existente=usuario)
            if fallo:
                return error('VALIDATION_ERROR', fallo, 400)
            rol_actual = perfil.rol if perfil else None
            rol_nuevo = valores.get('rol', rol_actual)
            clinicos = {PerfilUsuario.Rol.PACIENTE, PerfilUsuario.Rol.FISIOTERAPEUTA}
            if rol_nuevo != rol_actual and (rol_nuevo in clinicos or rol_actual in clinicos):
                return error('CONFLICT', 'No se permite convertir directamente roles clínicos.', 409)
            if usuario.pk == actor.pk and rol_nuevo != rol_actual:
                return error('FORBIDDEN', 'No puedes cambiar tu propio rol.', 403)
            for campo in ('first_name', 'last_name', 'email'):
                if campo in valores:
                    setattr(usuario, campo, valores[campo])
            usuario.save(update_fields=['first_name', 'last_name', 'email'])
            if perfil is None and rol_nuevo:
                perfil = PerfilUsuario.objects.create(usuario=usuario, rol=rol_nuevo, activo=usuario.is_active)
            if perfil:
                if 'telefono' in valores:
                    perfil.telefono = valores['telefono']
                if rol_nuevo:
                    perfil.rol = rol_nuevo
                perfil.save()
                asegurar_registro_rol(perfil)
            audit(actor, 'EDITAR_USUARIO_API', f'Se editó {usuario.username}.')
    except IntegrityError:
        return error('CONFLICT', 'Datos duplicados.', 409)
    return JsonResponse({'user': dto(usuario)})


def user_state(request, user_id):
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
    activar = data['activo']
    with transaction.atomic():
        usuario = User.objects.select_for_update().filter(pk=user_id).first()
        if not usuario:
            return error('NOT_FOUND', 'Usuario no encontrado.', 404)
        if usuario.is_superuser or usuario.pk == actor.pk:
            return error('FORBIDDEN', 'No se permite cambiar esta cuenta.', 403)
        perfil = getattr(usuario, 'perfil', None)
        if not activar and perfil and tiene_citas_pendientes(perfil):
            return error('CONFLICT', 'La cuenta tiene citas activas o futuras.', 409)
        sincronizar_estado(usuario, activar)
        audit(actor, 'ESTADO_USUARIO_API', f'{usuario.username}: activo={activar}.')
    return JsonResponse({'user': dto(usuario)})
