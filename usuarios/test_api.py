"""Pruebas de regresión para los endpoints de Juan.
Ejecutar: python manage.py test usuarios.test_api
"""
import json

from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.urls import reverse

from .models import PerfilUsuario

User = get_user_model()
PASSWORD = 'ClaveSegura.2026$'


class IdentidadAPITest(TestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            username='admin_prueba', password=PASSWORD, email='admin@example.org',
            first_name='Ana', last_name='Admin',
        )
        self.admin_perfil = PerfilUsuario.objects.create(
            usuario=self.admin, rol=PerfilUsuario.Rol.ADMINISTRADOR,
        )
        self.recep = User.objects.create_user(
            username='recep_prueba', password=PASSWORD, email='recep@example.org',
            first_name='Renata', last_name='Recepcionista',
        )
        PerfilUsuario.objects.create(usuario=self.recep, rol=PerfilUsuario.Rol.RECEPCIONISTA)

    def json(self, method, url, data=None, client=None, **kwargs):
        return getattr(client or self.client, method)(
            url, data=json.dumps(data or {}), content_type='application/json', **kwargs,
        )

    def test_sesion_real_me_y_logout(self):
        self.assertEqual(self.client.get('/api/v1/auth/me/').status_code, 401)
        invalida = self.json('post', '/api/v1/auth/login/', {
            'username': self.admin.username, 'password': 'incorrecta',
        })
        self.assertEqual(invalida.status_code, 401)
        respuesta = self.json('post', '/api/v1/auth/login/', {
            'username': self.admin.username, 'password': PASSWORD,
        })
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()['user']['rol'], 'ADMINISTRADOR')
        self.assertNotIn('password', respuesta.json()['user'])
        self.assertEqual(self.client.get('/api/v1/auth/me/').status_code, 200)
        self.assertEqual(self.json('post', '/api/v1/auth/logout/').status_code, 200)
        self.assertEqual(self.client.get('/api/v1/auth/me/').status_code, 401)

    def test_usa_csrf_real_y_metodos_post(self):
        client = Client(enforce_csrf_checks=True)
        self.assertEqual(self.json('post', '/api/v1/auth/login/', {
            'username': self.admin.username, 'password': PASSWORD,
        }, client=client).status_code, 403)
        csrf = client.get('/api/v1/auth/csrf/').json()['csrfToken']
        respuesta = self.json('post', '/api/v1/auth/login/', {
            'username': self.admin.username, 'password': PASSWORD,
        }, client=client, HTTP_X_CSRFTOKEN=csrf)
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(client.get('/api/v1/auth/me/').status_code, 200)
        self.assertEqual(client.get('/api/v1/auth/logout/').status_code, 405)

    def test_perfiles_inactivos_y_sin_perfil_no_pueden_autenticarse(self):
        self.admin_perfil.activo = False
        self.admin_perfil.save()
        self.assertEqual(self.json('post', '/api/v1/auth/login/', {
            'username': self.admin.username, 'password': PASSWORD,
        }).status_code, 401)
        orphan = User.objects.create_user(username='huerfano', password=PASSWORD)
        self.assertEqual(self.json('post', '/api/v1/auth/login/', {
            'username': orphan.username, 'password': PASSWORD,
        }).status_code, 401)

    def test_gestion_usuarios_solo_admin_y_respuesta_sin_datos_clinicos(self):
        self.client.force_login(self.recep)
        self.assertEqual(self.client.get('/api/v1/usuarios/').status_code, 403)
        self.assertEqual(self.json('post', '/api/v1/usuarios/', {
            'username': 'intruso', 'password': PASSWORD,
        }).status_code, 403)
        self.client.force_login(self.admin)
        lista = self.client.get('/api/v1/usuarios/')
        self.assertEqual(lista.status_code, 200)
        self.assertTrue(len(lista.json()['items']) >= 2)
        self.assertNotIn('password', str(lista.content))
        self.assertNotIn('antecedentes_medicos', str(lista.content))

    def test_crear_editar_desactivar_reactivar_y_auditoria(self):
        self.client.force_login(self.admin)
        nuevo = {
            'username': 'nuevo_recep', 'password': 'SeguraNueva.2026$',
            'first_name': 'Patricia', 'last_name': 'Pérez',
            'email': 'patricia@example.org', 'telefono': '5551234567',
            'rol': 'RECEPCIONISTA',
        }
        respuesta = self.json('post', '/api/v1/usuarios/', nuevo)
        self.assertEqual(respuesta.status_code, 201)
        usuario_id = respuesta.json()['user']['id']
        self.assertNotIn('password', respuesta.json()['user'])
        self.assertEqual(self.json('post', '/api/v1/usuarios/', nuevo).status_code, 400)
        detalle = f'/api/v1/usuarios/{usuario_id}/'
        editado = self.json('patch', detalle, {'telefono': '5551234568'})
        self.assertEqual(editado.status_code, 200)
        self.assertEqual(editado.json()['user']['telefono'], '5551234568')
        self.assertEqual(self.json('patch', detalle, {'is_superuser': True}).status_code, 400)
        estado = f'/api/v1/usuarios/{usuario_id}/estado/'
        self.assertFalse(self.json('patch', estado, {'activo': False}).json()['user']['activo'])
        self.assertFalse(User.objects.get(pk=usuario_id).is_active)
        self.assertFalse(PerfilUsuario.objects.get(usuario_id=usuario_id).activo)
        self.assertTrue(self.json('patch', estado, {'activo': True}).json()['user']['activo'])
        from administracion.models import RegistroActividad
        self.assertGreaterEqual(RegistroActividad.objects.filter(modulo='usuarios_api').count(), 3)

    def test_alta_general_fisioterapeuta_exige_cedula(self):
        from fisioterapeutas.models import Fisioterapeuta
        self.client.force_login(self.admin)
        nuevo = {'username': 'nuevo_fisio_cedula', 'password': 'SeguraNueva.2026$',
                 'first_name': 'Patricia', 'last_name': 'Pérez',
                 'email': 'patricia.fisio@example.org', 'rol': 'FISIOTERAPEUTA'}
        for extra in ({}, {'cedula_profesional': ''}, {'cedula_profesional': '   '}):
            self.assertEqual(self.json('post', '/api/v1/usuarios/', {**nuevo, **extra}).status_code, 400)
            self.assertFalse(User.objects.filter(username=nuevo['username']).exists())
        respuesta = self.json('post', '/api/v1/usuarios/', {**nuevo, 'cedula_profesional': 'QA-CED-ALTA'})
        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(Fisioterapeuta.objects.get(usuario__usuario__username=nuevo['username']).cedula_profesional,
                         'QA-CED-ALTA')
        duplicado = {**nuevo, 'username': 'otro_fisio_cedula', 'email': 'otro.fisio@example.org',
                     'cedula_profesional': 'qa-ced-alta'}
        self.assertEqual(self.json('post', '/api/v1/usuarios/', duplicado).status_code, 409)
        self.assertFalse(User.objects.filter(username=duplicado['username']).exists())

    def test_no_cambia_rol_clinico_ni_se_desactiva_a_si_mismo(self):
        self.client.force_login(self.admin)
        usuario_id = self.recep.pk
        self.assertEqual(self.json('patch', f'/api/v1/usuarios/{usuario_id}/', {
            'rol': 'FISIOTERAPEUTA',
        }).status_code, 409)
        self.assertEqual(self.json('patch', f'/api/v1/usuarios/{self.admin.pk}/estado/', {
            'activo': False,
        }).status_code, 403)
        self.assertEqual(self.json('patch', f'/api/v1/usuarios/{self.admin.pk}/', {
            'rol': 'PACIENTE',
        }).status_code, 409)

    def test_cambio_contrasena_invalida_la_anterior_y_mantiene_sesion(self):
        self.client.force_login(self.admin)
        respuesta = self.json('post', '/api/v1/auth/change-password/', {
            'current_password': PASSWORD, 'new_password': 'NuevaClaveSegura.2026!',
        })
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(self.client.get('/api/v1/auth/me/').status_code, 200)
        usuario = User.objects.get(pk=self.admin.pk)
        self.assertTrue(usuario.check_password('NuevaClaveSegura.2026!'))
        self.assertFalse(usuario.check_password(PASSWORD))
