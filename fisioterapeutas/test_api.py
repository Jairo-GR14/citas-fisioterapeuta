"""Pruebas de la API JSON de fisioterapeutas y horarios.

Ejecutar: python manage.py test fisioterapeutas.test_api
"""

import json

from django.contrib.auth import get_user_model
from django.test import TestCase

from fisioterapeutas.models import Fisioterapeuta, HorarioDisponible
from pacientes.models import Paciente

from usuarios.models import PerfilUsuario

User = get_user_model()
PASSWORD = 'ClaveSegura.2026$'


class FisioterapeutasAPITests(TestCase):

    def setUp(self):
        self.admin = User.objects.create_user(
            username='admin_fis_api', password=PASSWORD,
            email='adminfis@example.org', first_name='Ana', last_name='Admin',
        )
        self.perfil_admin = PerfilUsuario.objects.create(
            usuario=self.admin, rol=PerfilUsuario.Rol.ADMINISTRADOR,
        )
        self.recepcion = User.objects.create_user(
            username='recep_fis_api', password=PASSWORD,
            email='recepfis@example.org', first_name='Renata', last_name='Recepcion',
        )
        self.perfil_recepcion = PerfilUsuario.objects.create(
            usuario=self.recepcion, rol=PerfilUsuario.Rol.RECEPCIONISTA,
        )
        self.fisio_usuario = User.objects.create_user(
            username='fisio_fis_api', password=PASSWORD,
            email='fisiofis@example.org', first_name='Luis', last_name='Flores',
        )
        self.perfil_fisio = PerfilUsuario.objects.create(
            usuario=self.fisio_usuario, rol=PerfilUsuario.Rol.FISIOTERAPEUTA,
        )
        self.fisio = Fisioterapeuta.objects.create(
            usuario=self.perfil_fisio, especialidad='Ortopedia', cedula_profesional='QA-CED-EXISTENTE',
        )
        self.paciente_usuario = User.objects.create_user(
            username='paciente_fis_api', password=PASSWORD,
            email='pacifis@example.org', first_name='Pedro', last_name='Perez',
        )
        self.perfil_pac_paciente = PerfilUsuario.objects.create(
            usuario=self.paciente_usuario, rol=PerfilUsuario.Rol.PACIENTE,
        )
        self.paciente = Paciente.objects.create(
            usuario=self.perfil_pac_paciente,
        )

    def json(self, method, url, data=None, client=None, **kwargs):
        return getattr(client or self.client, method)(
            url, data=json.dumps(data or {}), content_type='application/json', **kwargs,
        )

    def login(self, user):
        self.client.force_login(user)

    # =========================================================
    # LISTADO
    # =========================================================

    def test_sin_sesion_no_consulta_fisioterapeutas(self):
        respuesta = self.client.get('/api/v1/fisioterapeutas/')
        self.assertEqual(respuesta.status_code, 401)

    def test_recepcionista_consulta_profesionales_activos(self):
        self.login(self.recepcion)
        respuesta = self.client.get('/api/v1/fisioterapeutas/')
        self.assertEqual(respuesta.status_code, 200)
        items = respuesta.json()['items']
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]['id'], str(self.fisio.pk))
        self.assertEqual(items[0]['especialidad'], 'Ortopedia')

    # =========================================================
    # ALTA
    # =========================================================

    def test_recepcionista_no_puede_crear_fisioterapeuta(self):
        self.login(self.recepcion)
        respuesta = self.json('post', '/api/v1/fisioterapeutas/', {
            'username': 'nuevo_fis_api', 'password1': PASSWORD, 'password2': PASSWORD,
            'nombre': 'Nuevo', 'apellidos': 'Fisio', 'email': 'nuevofis@example.org',
        })
        self.assertEqual(respuesta.status_code, 403)

    def test_admin_rechaza_cedula_ausente_vacia_o_invalida(self):
        self.login(self.admin)
        base = {'username': 'nuevo_fis_api', 'password1': PASSWORD, 'password2': PASSWORD,
                'nombre': 'Nuevo', 'apellidos': 'Fisio', 'email': 'nuevofis@example.org'}
        for extra in ({}, {'cedula_profesional': ''}, {'cedula_profesional': '   '},
                      {'cedula_profesional': None}, {'cedula_profesional': 12345}):
            with self.subTest(extra=extra):
                self.assertEqual(self.json('post', '/api/v1/fisioterapeutas/', {**base, **extra}).status_code, 400)
                self.assertFalse(User.objects.filter(username=base['username']).exists())
        self.assertEqual(self.json('patch', f'/api/v1/fisioterapeutas/{self.fisio.pk}/',
                                   {'cedula_profesional': ''}).status_code, 400)
        self.fisio.refresh_from_db()
        self.assertEqual(self.fisio.cedula_profesional, 'QA-CED-EXISTENTE')

    def test_admin_crea_fisioterapeuta(self):
        self.login(self.admin)
        respuesta = self.json('post', '/api/v1/fisioterapeutas/', {
            'username': 'nuevo_fis_api', 'password1': PASSWORD, 'password2': PASSWORD,
            'nombre': 'Nuevo', 'apellidos': 'Fisio', 'email': 'nuevofis@example.org',
            'especialidad': 'Neurologia', 'cedula_profesional': '12345',
        })
        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(respuesta.json()['item']['especialidad'], 'Neurologia')

    # =========================================================
    # DETALLE / EDICION / ESTADO
    # =========================================================

    def test_admin_edita_fisioterapeuta_y_paciente_no(self):
        self.login(self.admin)
        respuesta = self.json('patch', f'/api/v1/fisioterapeutas/{self.fisio.pk}/', {
            'especialidad': 'Ortopedia y rehabilitacion',
        })
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()['item']['especialidad'], 'Ortopedia y rehabilitacion')

        self.client.force_login(self.paciente_usuario)
        respuesta = self.json('patch', f'/api/v1/fisioterapeutas/{self.fisio.pk}/', {
            'especialidad': 'Intento',
        })
        self.assertEqual(respuesta.status_code, 403)

    def test_admin_cambia_estado_fisioterapeuta(self):
        self.login(self.admin)
        respuesta = self.json('patch', f'/api/v1/fisioterapeutas/{self.fisio.pk}/estado/', {
            'activo': False,
        })
        self.assertEqual(respuesta.status_code, 200)
        self.assertFalse(respuesta.json()['item']['activo'])
        self.perfil_fisio.refresh_from_db()
        self.assertFalse(self.perfil_fisio.activo)

    # =========================================================
    # HORARIOS
    # =========================================================

    def test_horarios_crear_solapado_da_conflicto_y_valido_201(self):
        self.login(self.admin)
        respuesta = self.json('post', f'/api/v1/fisioterapeutas/{self.fisio.pk}/horarios/', {
            'dia_semana': 1, 'hora_inicio': '09:00', 'hora_fin': '13:00', 'activo': True,
        })
        self.assertEqual(respuesta.status_code, 201)

        respuesta = self.json('post', f'/api/v1/fisioterapeutas/{self.fisio.pk}/horarios/', {
            'dia_semana': 1, 'hora_inicio': '10:00', 'hora_fin': '12:00', 'activo': True,
        })
        self.assertEqual(respuesta.status_code, 409)

        respuesta = self.client.get(f'/api/v1/fisioterapeutas/{self.fisio.pk}/horarios/')
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(len(respuesta.json()['items']), 1)
