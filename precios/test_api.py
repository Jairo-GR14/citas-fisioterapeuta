"""Pruebas aisladas del contrato, sin modificar config/urls.py."""
from decimal import Decimal
import json

from django.contrib.auth import get_user_model
from django.test import Client, override_settings
from django.urls import include, path

from citas.tests import DatosCitas
from usuarios.api_views import csrf_token
from usuarios.models import PerfilUsuario
from .models import Servicio

# URLconf exclusivo de estas pruebas; no habilita rutas en producción.
urlpatterns = [
    path('api/v1/servicios/', include('precios.api_urls')),
    path('api/v1/auth/csrf/', csrf_token),
    path('api/v1/citas/', include('citas.api_urls')),
]
BASE = '/api/v1/servicios/'


@override_settings(ROOT_URLCONF='precios.test_api')
class ServiciosAPITests(DatosCitas):
    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.servicio.duracion_minutos = 90
        cls.servicio.descripcion = 'Atención individual'
        cls.servicio.save()
        cls.otro_servicio.activo = False
        cls.otro_servicio.save()
        User = get_user_model()
        cls.sin_perfil = User.objects.create_user(username='sin_perfil_precios')
        cls.inactivo = User.objects.create_user(username='inactivo_precios')
        PerfilUsuario.objects.create(usuario=cls.inactivo, rol=PerfilUsuario.Rol.ADMINISTRADOR, activo=False)
        cls.superuser = User.objects.create_user(username='super_precios', is_superuser=True, is_staff=True)
        cls.super_inactivo = User.objects.create_user(username='super_inactivo_precios', is_superuser=True)
        PerfilUsuario.objects.create(usuario=cls.super_inactivo, rol=PerfilUsuario.Rol.ADMINISTRADOR, activo=False)
        cls.cuenta_inactiva = User.objects.create_user(username='cuenta_inactiva_precios', is_active=False)
        PerfilUsuario.objects.create(usuario=cls.cuenta_inactiva, rol=PerfilUsuario.Rol.ADMINISTRADOR)

    def setUp(self):
        super().setUp()
        self.client.force_login(self.admin)

    def url(self, service=None, state=False):
        service = self.servicio if service is None else service
        pk = getattr(service, 'pk', service)
        return f'{BASE}{pk}/' + ('estado/' if state else '')

    def send(self, method, url, data, client=None, **kwargs):
        client = client or self.client

        if method.lower() == 'get':
            return client.get(url, data=data, **kwargs)

        return getattr(client, method)(
            url,
            data=json.dumps(data),
            content_type='application/json',
            **kwargs
        )

    def create(self, **changes):
        data = {'nombre': 'Servicio nuevo', 'precio_base': '425.50'}
        data.update(changes)
        return self.send('post', BASE, data)

    def assert_error(self, response, status, code):
        self.assertEqual(response.status_code, status, response.content)
        self.assertEqual(response.json()['error']['code'], code)

    def test_listado_admin_dto(self):
        response = self.client.get(BASE)
        self.assertEqual(response.status_code, 200)
        items = response.json()['items']
        self.assertEqual(len(items), 2)
        item = next(i for i in items if i['id'] == str(self.servicio.pk))
        self.assertEqual(item, {'id': str(self.servicio.pk), 'nombre': self.servicio.nombre,
                               'descripcion': 'Atención individual', 'precioBaseCents': 40000,
                               'duracion_minutos': 90, 'activo': True})

    def test_busqueda_nombre_descripcion_y_orden(self):
        for search in (' VALORACIÓN ', ' individual '):
            with self.subTest(search=search):
                self.assertEqual([i['id'] for i in self.client.get(BASE, {'buscar': search}).json()['items']],
                                 [str(self.servicio.pk)])
        self.assertEqual(self.client.get(BASE, {'buscar': 'nada coincide'}).json(), {'items': []})
        self.assertEqual(len(self.client.get(BASE, {'buscar': '  '}).json()['items']), 2)
        self.assert_error(self.client.get(BASE, {'buscar': 'x'*121}), 400, 'VALIDATION_ERROR')
        self.assertEqual(self.client.get(BASE, {'buscar': 'x'*120}).status_code, 200)
        expected = [str(s.pk) for s in Servicio.objects.order_by('nombre', 'pk')]
        self.assertEqual([i['id'] for i in self.client.get(BASE).json()['items']], expected)

    def test_listado_sin_truncamiento(self):
        Servicio.objects.bulk_create([Servicio(nombre=f'Extra {i:03}', precio_base=Decimal('1.00')) for i in range(105)])
        self.assertEqual(len(self.client.get(BASE).json()['items']), 107)

    def test_lectores_solo_activos_y_escrituras_prohibidas(self):
        for user in (self.recepcionista, self.usuario_fisio, self.usuario_paciente):
            with self.subTest(user=user.username):
                self.client.force_login(user)
                self.assertEqual([i['id'] for i in self.client.get(BASE).json()['items']], [str(self.servicio.pk)])
                self.assertEqual(self.client.get(BASE, {'buscar': self.otro_servicio.nombre}).json(), {'items': []})
                self.assertEqual(self.client.get(self.url()).status_code, 200)
                hidden = self.client.get(self.url(self.otro_servicio))
                missing = self.client.get(self.url(999999))
                self.assert_error(hidden, 404, 'NOT_FOUND')
                self.assertEqual(hidden.json(), missing.json())
                self.assert_error(self.create(), 403, 'FORBIDDEN')
                for target in (self.servicio, self.otro_servicio, 999999):
                    self.assert_error(self.send('patch', self.url(target), {'precio_base': '1'}), 403, 'FORBIDDEN')
                    self.assert_error(self.send('patch', self.url(target, True), {'activo': False}), 403, 'FORBIDDEN')
        self.assertEqual(Servicio.objects.count(), 2)

    def test_anonimo_y_perfiles_no_habilitados(self):
        self.client.logout()
        for method, url, data in [('get', BASE, {}), ('get', self.url(), {}), ('post', BASE, {}),
                                  ('patch', self.url(), {}), ('patch', self.url(state=True), {})]:
            self.assert_error(self.send(method, url, data), 401, 'UNAUTHENTICATED')
        for user in (self.sin_perfil, self.inactivo, self.super_inactivo):
            self.client.force_login(user)
            self.assert_error(self.client.get(BASE), 403, 'FORBIDDEN')
            self.assert_error(self.create(), 403, 'FORBIDDEN')
        # ModelBackend no restaura una sesión de cuenta inactiva.
        self.client.force_login(self.cuenta_inactiva)
        self.assertIn(self.client.get(BASE).status_code, (401, 403))

    def test_superusuario_sin_perfil(self):
        self.client.force_login(self.superuser)
        self.assertEqual(len(self.client.get(BASE).json()['items']), 2)
        self.assertEqual(self.create().status_code, 201)

    def test_detalle_admin_y_no_encontrado(self):
        self.assertEqual(self.client.get(self.url(self.otro_servicio)).json()['item']['activo'], False)
        self.assert_error(self.client.get(self.url(999999)), 404, 'NOT_FOUND')
        self.assert_error(self.client.get(self.url(2**63)), 404, 'NOT_FOUND')
        self.assert_error(self.send('patch', self.url(999999), {'nombre': 'X'}), 404, 'NOT_FOUND')
        self.assert_error(self.send('patch', self.url(999999, True), {'activo': True}), 404, 'NOT_FOUND')

    def test_alta_minima_defaults_y_centavos(self):
        response = self.create()
        self.assertEqual(response.status_code, 201, response.content)
        item = response.json()['item']
        self.assertEqual(item['precioBaseCents'], 42550)
        self.assertEqual(item['duracion_minutos'], 60)
        self.assertEqual(item['descripcion'], '')
        self.assertIs(item['activo'], True)
        self.assertEqual(Servicio.objects.get(pk=item['id']).precio_base, Decimal('425.50'))

    def test_alta_completa_inactiva(self):
        response = self.create(nombre='  Terapia nueva  ', descripcion=' Texto ', duracion_minutos='45', activo=False)
        self.assertEqual(response.status_code, 201, response.content)
        item = response.json()['item']
        self.assertEqual((item['nombre'], item['descripcion'], item['duracion_minutos'], item['activo']), ('Terapia nueva', 'Texto', 45, False))

    def test_alta_duracion_vacia(self):
        for i, value in enumerate((None, '')):
            response = self.create(nombre=f'Vacío {i}', duracion_minutos=value)
            self.assertEqual(response.status_code, 201, response.content)
            self.assertEqual(response.json()['item']['duracion_minutos'], 60)

    def test_nombre_duplicado_inactivo_y_edicion(self):
        name = self.otro_servicio.nombre.swapcase()
        self.assert_error(self.create(nombre=' ' + name + ' '), 409, 'CONFLICT')
        self.assert_error(self.create(nombre=self.servicio.nombre.upper()), 409, 'CONFLICT')
        self.assert_error(self.send('patch', self.url(), {'nombre': name}), 409, 'CONFLICT')
        self.assertEqual(self.send('patch', self.url(), {'nombre': self.servicio.nombre.swapcase()}).status_code, 200)

    def test_limites_nombre_y_tipos_texto(self):
        for value in ('', '  ', None, 12, 'x'*101, '\x00'):
            with self.subTest(value=value):
                self.assert_error(self.create(nombre=value), 400, 'VALIDATION_ERROR')
        self.assertEqual(self.create(nombre='x'*100).status_code, 201)
        self.assert_error(self.create(descripcion=None), 400, 'VALIDATION_ERROR')
        self.assert_error(self.create(activo='false'), 400, 'VALIDATION_ERROR')

    def test_precio_exacto_limites(self):
        for i, (price, cents) in enumerate((('0.01', 1), ('19.99', 1999), ('999999.99', 99999999), ('1', 100))):
            with self.subTest(price=price):
                response = self.create(nombre=f'Precio {i}', precio_base=price)
                self.assertEqual(response.status_code, 201, response.content)
                self.assertEqual(response.json()['item']['precioBaseCents'], cents)

    def test_precio_invalido(self):
        for value in ('0', '-1', '1000000', '1.001', '1,25', '$1', '1e2', 1, True, None, ''):
            with self.subTest(value=value):
                response = self.create(precio_base=value)
                self.assert_error(response, 400, 'VALIDATION_ERROR')
                self.assertIn('precio_base', response.json()['error']['fieldErrors'])
        self.assertEqual(Servicio.objects.count(), 2)

    def test_duracion_limites(self):
        for value in (14, 481, 15.5, True, '15.5', ' 45 ', 0):
            with self.subTest(value=value):
                self.assert_error(self.create(duracion_minutos=value), 400, 'VALIDATION_ERROR')
        for i, value in enumerate((15, 480, '45')):
            self.assertEqual(self.create(nombre=f'Duración {i}', duracion_minutos=value).status_code, 201)

    def test_patch_precio_y_descripcion_preserva_campos(self):
        response = self.send('patch', self.url(), {'precio_base': '430.05', 'descripcion': ''})
        self.assertEqual(response.status_code, 200, response.content)
        self.servicio.refresh_from_db()
        self.assertEqual(self.servicio.precio_base, Decimal('430.05'))
        self.assertEqual(self.servicio.descripcion, '')
        self.assertEqual(self.servicio.duracion_minutos, 90)
        self.assertTrue(self.servicio.activo)
        self.assertEqual(response.json()['item']['precioBaseCents'], 43005)

    def test_patch_duracion_omitida_vacia_y_nula(self):
        for data in ({'descripcion': 'Actualizado'}, {'duracion_minutos': ''}, {'duracion_minutos': None}):
            response = self.send('patch', self.url(), data)
            self.assertEqual(response.status_code, 200, response.content)
            self.assertEqual(response.json()['item']['duracion_minutos'], 90)
        self.assertEqual(self.send('patch', self.url(), {'duracion_minutos': 45}).json()['item']['duracion_minutos'], 45)

    def test_patch_inactivo_no_reactiva(self):
        response = self.send('patch', self.url(self.otro_servicio), {'precio_base': '5.00'})
        self.assertEqual(response.status_code, 200, response.content)
        self.assertIs(response.json()['item']['activo'], False)
        self.otro_servicio.refresh_from_db()
        self.assertFalse(self.otro_servicio.activo)

    def test_patch_invalido_no_guarda_parcialmente(self):
        for data in ({}, {'activo': False}, {'id': '99'}, {'precioBaseCents': 2}, {'descripcion': 'No guardar', 'precio_base': '0'}):
            self.assert_error(self.send('patch', self.url(), data), 400, 'VALIDATION_ERROR')
        self.servicio.refresh_from_db()
        self.assertEqual(self.servicio.descripcion, 'Atención individual')
        self.assertEqual(self.servicio.precio_base, Decimal('400.00'))

    def test_estado_idempotente_y_reactivacion(self):
        for value in (False, False, True):
            response = self.send('patch', self.url(state=True), {'activo': value})
            self.assertEqual(response.status_code, 200, response.content)
            self.assertIs(response.json()['item']['activo'], value)
            self.servicio.refresh_from_db()
            self.assertIs(self.servicio.activo, value)
            self.assertEqual(self.servicio.precio_base, Decimal('400.00'))
            self.assertEqual(self.servicio.duracion_minutos, 90)

    def test_estado_rechaza_valores_y_campos(self):
        for data in ({}, {'activo': None}, {'activo': ''}, {'activo': 'false'}, {'activo': 0}, {'activo': False, 'nombre': 'X'}):
            self.assert_error(self.send('patch', self.url(state=True), data), 400, 'VALIDATION_ERROR')
        self.servicio.refresh_from_db()
        self.assertTrue(self.servicio.activo)

    def test_json_invalido_y_limite(self):
        for raw in ('{', '', '{"precio_base":NaN}', 'x'*16385):
            response = self.client.post(BASE, data=raw, content_type='application/json')
            self.assert_error(response, 400, 'BAD_REQUEST')
        self.assert_error(self.client.post(BASE, {'nombre': 'formulario'}), 400, 'BAD_REQUEST')
        for data in ([], {'id': '3'}, {'precioBaseCents': 1}):
            self.assert_error(self.send('post', BASE, data), 400, 'VALIDATION_ERROR')

    def test_metodos_no_permitidos(self):
        for method, url, allowed in [('delete', BASE, 'GET, POST'), ('put', self.url(), 'GET, PATCH'),
                                     ('delete', self.url(), 'GET, PATCH'), ('get', self.url(state=True), 'PATCH')]:
            response = self.send(method, url, {})
            self.assert_error(response, 405, 'METHOD_NOT_ALLOWED')
            self.assertEqual(response['Allow'], allowed)

    def test_csrf_real_para_todas_las_escrituras(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.admin)
        operations = [('post', BASE, {'nombre': 'CSRF nuevo', 'precio_base': '1.00'}, 201),
                      ('patch', self.url(), {'precio_base': '2.00'}, 200),
                      ('patch', self.url(state=True), {'activo': False}, 200)]
        token = client.get('/api/v1/auth/csrf/').json()['csrfToken']
        for method, url, data, status in operations:
            with self.subTest(method=method, url=url):
                self.assertEqual(self.send(method, url, data, client=client).status_code, 403)
                self.assertEqual(self.send(method, url, data, client=client, HTTP_X_CSRFTOKEN='invalid').status_code, 403)
                response = self.send(method, url, data, client=client, HTTP_X_CSRFTOKEN=token)
                self.assertEqual(response.status_code, status, response.content)

    def test_citas_conservan_historial_y_opciones_agenda(self):
        cita = self.crear_cita(duracion_minutos=90, costo_final=Decimal('0.00'))
        before = self.client.get('/api/v1/citas/opciones/')
        self.assertEqual(before.status_code, 200, before.content)
        self.assertIn(str(self.servicio.pk), [s['id'] for s in before.json()['services']])
        self.assertEqual(self.send('patch', self.url(), {'precio_base': '999.00', 'duracion_minutos': 120}).status_code, 200)
        self.assertEqual(self.send('patch', self.url(state=True), {'activo': False}).status_code, 200)
        cita.refresh_from_db()
        self.assertEqual(cita.servicio_id, self.servicio.pk)
        self.assertEqual(cita.costo_estimado, Decimal('400.00'))
        self.assertEqual(cita.duracion_minutos, 90)
        self.assertEqual(cita.costo_final, Decimal('0.00'))
        after = self.client.get('/api/v1/citas/opciones/')
        self.assertEqual(after.status_code, 200, after.content)
        self.assertNotIn(str(self.servicio.pk), [s['id'] for s in after.json()['services']])
