"""Pruebas de la API JSON de pacientes para React + Vite.

Ejecutar: python manage.py test pacientes.test_api
"""

import json

from django.contrib.auth import get_user_model
from django.test import Client, TestCase

from .models import Paciente
from usuarios.models import PerfilUsuario

User = get_user_model()
PASSWORD = 'ClaveSegura.2026$'


class PacientesAPITests(TestCase):

    def setUp(self):
        self.admin = User.objects.create_user(
            username='admin_pac_api', password=PASSWORD,
            email='adminpac@example.org', first_name='Ana', last_name='Admin',
        )
        self.perfil_admin = PerfilUsuario.objects.create(
            usuario=self.admin, rol=PerfilUsuario.Rol.ADMINISTRADOR,
        )
        self.recepcion = User.objects.create_user(
            username='recep_pac_api', password=PASSWORD,
            email='recepac@example.org', first_name='Renata', last_name='Recepcion',
        )
        self.perfil_recepcion = PerfilUsuario.objects.create(
            usuario=self.recepcion, rol=PerfilUsuario.Rol.RECEPCIONISTA,
        )
        self.paciente_usuario = User.objects.create_user(
            username='paciente_pac_api', password=PASSWORD,
            email='pacienteac@example.org', first_name='Pedro', last_name='Perez',
        )
        self.perfil_paciente = PerfilUsuario.objects.create(
            usuario=self.paciente_usuario, rol=PerfilUsuario.Rol.PACIENTE,
        )
        self.paciente = Paciente.objects.create(usuario=self.perfil_paciente)
        self.otro_usuario = User.objects.create_user(
            username='otro_pac_api', password=PASSWORD,
            email='otropac@example.org', first_name='Marta', last_name='Lopez',
        )
        self.perfil_otro = PerfilUsuario.objects.create(
            usuario=self.otro_usuario, rol=PerfilUsuario.Rol.PACIENTE,
        )
        self.otro_paciente = Paciente.objects.create(usuario=self.perfil_otro)

    def json(self, method, url, data=None, client=None, **kwargs):
        return getattr(client or self.client, method)(
            url, data=json.dumps(data or {}), content_type='application/json', **kwargs,
        )

    def login(self, user):
        self.client.force_login(user)

    # =========================================================
    # LISTADO
    # =========================================================

    def test_sin_sesion_no_consulta_pacientes(self):
        respuesta = self.client.get('/api/v1/pacientes/')
        self.assertEqual(respuesta.status_code, 401)
        respuesta = self.json('post', '/api/v1/pacientes/', {})
        self.assertEqual(respuesta.status_code, 401)

    def test_recepcionista_lista_pacientes_y_paciente_solo_el_su_o_su_citas(self):
        self.login(self.recepcion)
        respuesta = self.client.get('/api/v1/pacientes/')
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(len(respuesta.json()['items']), 2)

        self.client.force_login(self.paciente_usuario)
        respuesta = self.client.get('/api/v1/pacientes/')
        self.assertEqual(respuesta.status_code, 200)
        items = respuesta.json()['items']
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]['id'], str(self.paciente.pk))
        self.assertNotIn('antecedentes_medicos', items[0])

    def test_busqueda_nombre_completo_conserva_campos_existentes(self):
        self.perfil_paciente.telefono = '5551234567'
        self.perfil_paciente.save(update_fields=['telefono'])
        self.login(self.recepcion)
        for buscar in ('Pedro Perez', 'pedro perez', 'Pedro   Perez',
                       'dro Pe', 'Pedro', 'Perez', self.paciente_usuario.username,
                       self.paciente_usuario.email, '5551234567'):
            with self.subTest(buscar=buscar):
                respuesta = self.client.get('/api/v1/pacientes/', {'buscar': buscar})
                self.assertEqual(respuesta.status_code, 200)
                self.assertEqual([p['id'] for p in respuesta.json()['items']], [str(self.paciente.pk)])
        respuesta = self.client.get('/api/v1/pacientes/', {'buscar': 'Pedro Lopez'})
        self.assertEqual(respuesta.json()['items'], [])

    def test_busqueda_nombre_completo_no_amplia_acceso_paciente(self):
        self.login(self.paciente_usuario)
        respuesta = self.client.get('/api/v1/pacientes/', {'buscar': 'Marta Lopez'})
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()['items'], [])
        respuesta = self.client.get('/api/v1/pacientes/', {'buscar': 'Pedro Perez'})
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual([p['id'] for p in respuesta.json()['items']], [str(self.paciente.pk)])

    # =========================================================
    # ALTA
    # =========================================================

    def test_admin_crea_paciente_y_rechaza_duplicado(self):
        self.login(self.admin)
        alta = {
            'username': 'nuevo_paciente_api', 'password1': 'ClaveSegura.2026$',
            'password2': 'ClaveSegura.2026$', 'nombre': 'Nuevo', 'apellidos': 'Paciente',
            'email': 'nuevoapi@example.org', 'telefono': '5550001111',
            'fecha_nacimiento': '1990-05-10', 'direccion': 'Calle Falsa 123',
            'contacto_emergencia': 'Familia Perez', 'telefono_emergencia': '5550002222',
        }
        respuesta = self.json('post', '/api/v1/pacientes/', alta)
        self.assertEqual(respuesta.status_code, 201)
        item = respuesta.json()['item']
        self.assertEqual(item['nombre'], 'Nuevo')
        self.assertEqual(item['activo'], True)
        self.assertTrue(Paciente.objects.filter(usuario__usuario__username='nuevo_paciente_api').exists())

        duplicado = dict(alta, email='otroapi@example.org')
        respuesta = self.json('post', '/api/v1/pacientes/', duplicado)
        self.assertEqual(respuesta.status_code, 409)

    def test_recepcion_no_puede_registrar_paciente_con_antecedentes(self):
        self.login(self.recepcion)
        respuesta = self.json('post', '/api/v1/pacientes/', {
            'username': 'con_antecedente', 'password1': 'ClaveSegura.2026$',
            'password2': 'ClaveSegura.2026$', 'nombre': 'Ana', 'apellidos': 'Lopez',
            'email': 'antecedente@example.org', 'antecedentes_medicos': 'Diabetes',
        })
        self.assertEqual(respuesta.status_code, 403)
        self.assertEqual(respuesta.json()['error']['code'], 'POLICY_REQUIRED')

    # =========================================================
    # EDICION
    # =========================================================

    def test_admin_edita_paciente_recepcion_y_paciente_no(self):
        self.login(self.admin)
        respuesta = self.json('patch', f'/api/v1/pacientes/{self.paciente.pk}/', {
            'direccion': 'Nueva direccion 456',
        })
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()['item']['direccion'], 'Nueva direccion 456')

        self.client.force_login(self.recepcion)
        respuesta = self.json('patch', f'/api/v1/pacientes/{self.paciente.pk}/', {
            'direccion': 'Otra direccion',
        })
        self.assertEqual(respuesta.status_code, 200)

        self.client.force_login(self.paciente_usuario)
        respuesta = self.json('patch', f'/api/v1/pacientes/{self.paciente.pk}/', {
            'direccion': 'Intento ajeno',
        })
        self.assertEqual(respuesta.status_code, 403)

    # =========================================================
    # ESTADO
    # =========================================================

    def test_admin_desactiva_paciente(self):
        self.login(self.admin)
        respuesta = self.json('patch', f'/api/v1/pacientes/{self.paciente.pk}/estado/', {
            'activo': False,
        })
        self.assertEqual(respuesta.status_code, 200)
        self.assertFalse(respuesta.json()['item']['activo'])
        self.assertFalse(Paciente.objects.get(pk=self.paciente.pk).activo)

        perfil_actualizado = PerfilUsuario.objects.get(pk=self.perfil_paciente.pk)
        self.assertFalse(perfil_actualizado.activo)
        self.paciente_usuario.refresh_from_db()
        self.assertFalse(self.paciente_usuario.is_active)
