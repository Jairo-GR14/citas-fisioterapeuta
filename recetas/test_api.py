"""Pruebas con URLconf aislado; no necesitan modificar config/urls.py."""
import json
from concurrent.futures import ThreadPoolExecutor
from datetime import date, time
from decimal import Decimal
from threading import Barrier

from django.contrib.auth import get_user_model
from django.db import close_old_connections, connection
from django.test import Client, RequestFactory, TestCase, TransactionTestCase, override_settings
from django.urls import include, path
from django.utils import timezone

from citas.models import Cita, MotivoConsulta
from consultas.models import Consulta
from fisioterapeutas.models import Fisioterapeuta
from pacientes.models import Paciente
from precios.models import Servicio
from usuarios.models import PerfilUsuario
from .models import Receta
from . import api_views

urlpatterns = [
    path('api/v1/', include('usuarios.api_urls')),
    path('api/v1/recetas/', include('recetas.api_urls')),
]
BASE = '/api/v1/recetas/'
FIELDS = set(api_views.FIELDS)
TOKEN = 'fecha_actualizacion'


def fixtures(target):
    def account(name, role):
        user = get_user_model().objects.create_user(username=name, password='Prueba12345!')
        profile = PerfilUsuario.objects.create(usuario=user, rol=role)
        return user, profile

    target.fisio, p = account('rec_fisio', 'FISIOTERAPEUTA')
    f = Fisioterapeuta.objects.create(usuario=p)
    target.other_fisio, p = account('rec_otro_fisio', 'FISIOTERAPEUTA')
    other_f = Fisioterapeuta.objects.create(usuario=p)
    target.patient, p = account('rec_paciente', 'PACIENTE')
    patient = Paciente.objects.create(usuario=p)
    target.other_patient, p = account('rec_otro_paciente', 'PACIENTE')
    other_p = Paciente.objects.create(usuario=p)
    target.admin, _ = account('rec_admin', 'ADMINISTRADOR')
    target.reception, _ = account('rec_recepcion', 'RECEPCIONISTA')
    target.inactive, p = account('rec_inactivo', 'FISIOTERAPEUTA')
    p.activo = False
    p.save(update_fields=['activo'])
    target.no_profile = get_user_model().objects.create_user(username='rec_sin_perfil')
    target.superuser = get_user_model().objects.create_superuser(username='rec_root', password='Prueba12345!')
    service = Servicio.objects.create(nombre='Servicio ficticio recetas API', precio_base=Decimal('350.00'))
    reason = MotivoConsulta.objects.create(nombre='Motivo ficticio recetas API')

    def consult(fisio, person, hour):
        cita = Cita.objects.create(
            fisioterapeuta=fisio, paciente=person, servicio=service, motivo=reason,
            fecha=date(2026, 11, 16), hora=time(hour), estado=Cita.Estado.EN_PROCESO,
            costo_estimado=Decimal('350.00'),
        )
        return Consulta.objects.create(cita=cita, fecha_inicio=timezone.now())

    target.consulta = consult(f, patient, 10)
    target.other_consulta = consult(other_f, other_p, 11)
    target.recipe = Receta.objects.create(consulta=target.consulta, indicaciones='Texto ficticio inicial',
                                          ejercicios='Ejercicio ficticio', frecuencia='Frecuencia inicial')
    target.other_recipe = Receta.objects.create(consulta=target.other_consulta, indicaciones='Texto ajeno ficticio')
    target.collection_url = f'{BASE}consulta/{target.consulta.pk}/'
    target.detail_url = f'{BASE}{target.recipe.pk}/'
    target.other_collection = f'{BASE}consulta/{target.other_consulta.pk}/'
    target.other_detail = f'{BASE}{target.other_recipe.pk}/'


@override_settings(ROOT_URLCONF='recetas.test_api',
                   PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class RecetasAPITests(TestCase):
    @classmethod
    def setUpTestData(cls):
        fixtures(cls)

    def setUp(self):
        self.client.force_login(self.fisio)

    def send(self, method, url, data=None, client=None, **kwargs):
        client = client or self.client
        if method == 'get':
            return client.get(url, data=data or {}, **kwargs)
        return getattr(client, method)(url, data=json.dumps(data), content_type='application/json', **kwargs)

    def err(self, response, status, code):
        self.assertEqual(response.status_code, status, response.content)
        self.assertEqual(response.json()['error']['code'], code)

    def version(self):
        return self.client.get(self.detail_url).json()['item'][TOKEN]

    def patch(self, data, version=None):
        return self.send('patch', self.detail_url, {TOKEN: self.version() if version is None else version, **data})

    def test_listado_y_dto_asignados(self):
        r = self.client.get(self.collection_url)
        self.assertEqual(r.status_code, 200)
        items = r.json()['items']
        self.assertEqual([x['id'] for x in items], [str(self.recipe.pk)])
        self.assertEqual(set(items[0]), FIELDS | {'id', 'consultaId', 'appointmentId', 'fecha_creacion', TOKEN})
        self.assertEqual(items[0]['consultaId'], str(self.consulta.pk))
        self.assertEqual(items[0]['appointmentId'], str(self.consulta.cita_id))
        self.assertIn('no-store', r['Cache-Control'])

    def test_listado_vacio_y_orden(self):
        Receta.objects.filter(consulta=self.consulta).delete()
        self.assertEqual(self.client.get(self.collection_url).json(), {'items': []})
        first = Receta.objects.create(consulta=self.consulta, indicaciones='Uno')
        second = Receta.objects.create(consulta=self.consulta, indicaciones='Dos')
        self.assertEqual([x['id'] for x in self.client.get(self.collection_url).json()['items']],
                         [str(second.pk), str(first.pk)])

    def test_alta_minima_sin_valoracion_ni_diagnostico(self):
        r = self.send('post', self.collection_url, {'indicaciones': 'Texto ficticio'})
        self.assertEqual(r.status_code, 201, r.content)
        item = r.json()['item']
        self.assertEqual(item['ejercicios'], '')
        self.assertEqual(item['consultaId'], str(self.consulta.pk))
        self.assertEqual(Receta.objects.get(pk=item['id']).consulta_id, self.consulta.pk)

    def test_alta_completa(self):
        data = {field: 'Texto ficticio' for field in FIELDS}
        r = self.send('post', self.collection_url, data)
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual({k: r.json()['item'][k] for k in FIELDS}, data)

    def test_indicaciones_obligatorias(self):
        count = Receta.objects.count()
        for data in ({}, {'indicaciones': ''}, {'indicaciones': '   '}, {'indicaciones': None}):
            with self.subTest(data=data):
                self.err(self.send('post', self.collection_url, data), 400, 'VALIDATION_ERROR')
        self.assertEqual(Receta.objects.count(), count)

    def test_limites_y_tipos(self):
        for field in ('repeticiones', 'frecuencia', 'duracion'):
            with self.subTest(field=field):
                self.err(self.send('post', self.collection_url, {'indicaciones': 'Texto', field: 'x'*101}), 400, 'VALIDATION_ERROR')
                self.assertEqual(self.send('post', self.collection_url, {'indicaciones': 'Texto', field: 'x'*100}).status_code, 201)
        for value in (True, 7, [], {}, None, '\x00', '\ud800'):
            with self.subTest(value=value):
                self.err(self.send('post', self.collection_url, {'indicaciones': value}), 400, 'VALIDATION_ERROR')

    def test_campos_mock_y_relaciones_rechazados(self):
        for field in ('tipo', 'titulo', 'contenido', 'proxima_revision', 'revision', 'consultaId', 'appointmentId', 'consulta', 'id', TOKEN):
            with self.subTest(field=field):
                self.err(self.send('post', self.collection_url, {'indicaciones': 'Texto', field: '1'}), 400, 'VALIDATION_ERROR')
        self.err(self.patch({'consultaId': str(self.other_consulta.pk), 'indicaciones': 'No guardar'}), 400, 'VALIDATION_ERROR')

    def test_json_invalido(self):
        for raw in ('{', '{"indicaciones":"a","indicaciones":"b"}', '{"indicaciones":NaN}', ' '*16385):
            self.err(self.client.post(self.collection_url, data=raw, content_type='application/json'), 400, 'BAD_REQUEST')
        self.err(self.client.post(self.collection_url, data={'indicaciones': 'HTML'}), 400, 'BAD_REQUEST')
        self.err(self.send('post', self.collection_url, []), 400, 'VALIDATION_ERROR')

    def test_detalle_y_404(self):
        r = self.client.get(self.detail_url)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['item']['id'], str(self.recipe.pk))
        self.err(self.client.get(f'{BASE}999999/'), 404, 'NOT_FOUND')
        self.err(self.client.get(f'{BASE}consulta/999999/'), 404, 'NOT_FOUND')

    def test_fisio_no_accede_a_consultas_ajenas(self):
        for url in (self.other_collection, self.other_detail):
            self.err(self.client.get(url), 404, 'NOT_FOUND')
        self.err(self.send('post', self.other_collection, {'indicaciones': 'Texto'}), 404, 'NOT_FOUND')
        self.err(self.send('patch', self.other_detail, {TOKEN: self.other_recipe.fecha_actualizacion.isoformat(), 'indicaciones': 'Texto'}), 404, 'NOT_FOUND')
        self.err(self.client.get(BASE + 'me/'), 403, 'FORBIDDEN')

    def test_paciente_solo_lectura_propia(self):
        self.client.force_login(self.patient)
        r = self.client.get(BASE + 'me/')
        self.assertEqual(r.status_code, 200)
        self.assertEqual([x['id'] for x in r.json()['items']], [str(self.recipe.pk)])
        self.assertEqual(self.client.get(self.detail_url).status_code, 200)
        self.err(self.client.get(self.other_detail), 404, 'NOT_FOUND')
        self.err(self.client.get(self.collection_url), 403, 'FORBIDDEN')
        self.err(self.send('post', self.collection_url, {'indicaciones': 'Texto'}), 403, 'FORBIDDEN')
        self.err(self.send('patch', self.detail_url, {TOKEN: 'x', 'indicaciones': 'Texto'}), 403, 'FORBIDDEN')
        self.client.force_login(self.other_patient)
        self.err(self.client.get(self.detail_url), 404, 'NOT_FOUND')
        self.assertEqual([x['id'] for x in self.client.get(BASE + 'me/').json()['items']], [str(self.other_recipe.pk)])

    def test_roles_denegados_incluye_superusuario(self):
        for user in (self.admin, self.reception, self.superuser, self.inactive, self.no_profile):
            with self.subTest(user=user.username):
                self.client.force_login(user)
                for url in (self.collection_url, self.detail_url, BASE + 'me/'):
                    self.err(self.client.get(url), 403, 'FORBIDDEN')
                self.err(self.send('post', self.collection_url, {'indicaciones': 'Texto'}), 403, 'FORBIDDEN')
                self.err(self.send('patch', self.detail_url, {TOKEN: 'x', 'indicaciones': 'Texto'}), 403, 'FORBIDDEN')

    def test_superusuario_con_perfil_fisio_tambien_denegado(self):
        PerfilUsuario.objects.create(usuario=self.superuser, rol='FISIOTERAPEUTA')
        self.client.force_login(self.superuser)
        self.err(self.client.get(self.detail_url), 403, 'FORBIDDEN')

    def test_anonimo_y_cuenta_desactivada(self):
        self.client.logout()
        for url in (self.collection_url, self.detail_url, BASE + 'me/'):
            self.err(self.client.get(url), 401, 'UNAUTHENTICATED')
        self.err(self.send('post', self.collection_url, {'indicaciones': 'Texto'}), 401, 'UNAUTHENTICATED')
        self.err(self.send('patch', self.detail_url, {TOKEN: 'x', 'indicaciones': 'Texto'}), 401, 'UNAUTHENTICATED')
        self.client.force_login(self.fisio)
        get_user_model().objects.filter(pk=self.fisio.pk).update(is_active=False)
        self.assertIn(self.client.get(self.detail_url).status_code, (401, 403))

    def test_patch_parcial_y_version(self):
        old = self.version()
        r = self.patch({'frecuencia': 'Nueva frecuencia', 'ejercicios': ''}, old)
        self.assertEqual(r.status_code, 200, r.content)
        item = r.json()['item']
        self.assertNotEqual(item[TOKEN], old)
        self.assertEqual(item['indicaciones'], self.recipe.indicaciones)
        self.assertEqual(item['ejercicios'], '')
        self.assertEqual(item['frecuencia'], 'Nueva frecuencia')
        self.recipe.refresh_from_db()
        self.assertEqual(self.recipe.fecha_actualizacion.isoformat(), item[TOKEN])

    def test_version_obsoleta_conflict_y_no_sobrescribe(self):
        old = self.version()
        self.assertEqual(self.patch({'indicaciones': 'Primera edición'}, old).status_code, 200)
        self.err(self.patch({'indicaciones': 'Segunda edición'}, old), 409, 'CONFLICT')
        self.recipe.refresh_from_db()
        self.assertEqual(self.recipe.indicaciones, 'Primera edición')

    def test_patch_token_obligatorio_y_campos_vacios(self):
        for data in ({'indicaciones': 'Texto'}, {TOKEN: ''}, {TOKEN: 5, 'indicaciones': 'Texto'}, {TOKEN: self.version()}):
            self.err(self.send('patch', self.detail_url, data), 400, 'VALIDATION_ERROR')

    def test_patch_invalido_no_guarda_parcialmente(self):
        old = self.version()
        self.err(self.patch({'indicaciones': ' ', 'frecuencia': 'No guardar'}, old), 400, 'VALIDATION_ERROR')
        self.recipe.refresh_from_db()
        self.assertEqual(self.recipe.frecuencia, 'Frecuencia inicial')
        self.assertEqual(self.recipe.fecha_actualizacion.isoformat(), old)

    def test_no_escribe_si_cita_no_en_proceso(self):
        old = self.version()
        for state in ('PROGRAMADA', 'CONFIRMADA', 'FINALIZADA', 'CANCELADA'):
            with self.subTest(state=state):
                Cita.objects.filter(pk=self.consulta.cita_id).update(estado=state)
                self.err(self.send('post', self.collection_url, {'indicaciones': 'Texto'}), 409, 'CONFLICT')
                self.err(self.patch({'indicaciones': 'No guardar'}, old), 409, 'CONFLICT')
                self.assertEqual(self.client.get(self.detail_url).status_code, 200)

    def test_fecha_finalizacion_tambien_bloquea(self):
        Consulta.objects.filter(pk=self.consulta.pk).update(fecha_finalizacion=timezone.now())
        self.err(self.send('post', self.collection_url, {'indicaciones': 'Texto'}), 409, 'CONFLICT')
        self.err(self.patch({'indicaciones': 'Texto'}), 409, 'CONFLICT')

    def test_lectura_historica_paciente(self):
        Cita.objects.filter(pk=self.consulta.cita_id).update(estado='FINALIZADA')
        Consulta.objects.filter(pk=self.consulta.pk).update(fecha_finalizacion=timezone.now())
        self.client.force_login(self.patient)
        self.assertEqual(self.client.get(self.detail_url).status_code, 200)
        self.assertEqual(len(self.client.get(BASE + 'me/').json()['items']), 1)

    def test_no_modifica_consulta_o_cita(self):
        cita = self.consulta.cita
        snapshot = (cita.estado, cita.costo_estimado, cita.fecha_actualizacion, self.consulta.fecha_actualizacion)
        self.assertEqual(self.patch({'indicaciones': 'Texto nuevo'}).status_code, 200)
        cita.refresh_from_db()
        self.consulta.refresh_from_db()
        self.assertEqual((cita.estado, cita.costo_estimado, cita.fecha_actualizacion, self.consulta.fecha_actualizacion), snapshot)

    def test_csrf_real(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.fisio)
        data = {'indicaciones': 'Texto'}
        patch = {TOKEN: self.version(), **data}
        self.assertEqual(self.send('post', self.collection_url, data, client=client).status_code, 403)
        self.assertEqual(self.send('patch', self.detail_url, patch, client=client).status_code, 403)
        csrf = client.get('/api/v1/auth/csrf/').json()['csrfToken']
        self.assertEqual(self.send('post', self.collection_url, data, client=client, HTTP_X_CSRFTOKEN=csrf).status_code, 201)
        self.assertEqual(self.send('patch', self.detail_url, patch, client=client, HTTP_X_CSRFTOKEN=csrf).status_code, 200)

    def test_metodos_no_permitidos(self):
        for method, url, allowed in [('delete', self.detail_url, {'GET','PATCH'}), ('put', self.collection_url, {'GET','POST'}), ('post', BASE+'me/', {'GET'})]:
            r = self.send(method, url, {})
            self.err(r, 405, 'METHOD_NOT_ALLOWED')
            self.assertEqual(set(r['Allow'].split(', ')), allowed)
        self.assertTrue(Receta.objects.filter(pk=self.recipe.pk).exists())


@override_settings(ROOT_URLCONF='recetas.test_api',
                   PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class RecetasConcurrencyTests(TransactionTestCase):
    """Conexiones reales independientes; CSRF ya se verifica con Client arriba."""
    def setUp(self):
        fixtures(self)

    def race(self, operations):
        barrier = Barrier(len(operations), timeout=15)
        user_id = self.fisio.pk

        def worker(operation):
            close_old_connections()
            try:
                user = get_user_model().objects.get(pk=user_id)
                # Cargar perfil antes de la barrera; la vista revalida bajo atomic.
                user.perfil
                barrier.wait()
                return operation(user)
            finally:
                connection.close()

        with ThreadPoolExecutor(max_workers=len(operations)) as pool:
            futures = [pool.submit(worker, op) for op in operations]
            return [future.result(timeout=30) for future in futures]

    def request_patch(self, user, data):
        request = RequestFactory().patch(self.detail_url, data=json.dumps(data), content_type='application/json')
        request.user = user
        request._dont_enforce_csrf_checks = True
        response = api_views.detail(request, self.recipe.pk)
        return response.status_code

    def test_dos_ediciones_con_misma_version(self):
        version = self.recipe.fecha_actualizacion.isoformat()
        def edit1(user):
            return self.request_patch(user, {TOKEN: version, 'indicaciones': 'Edicion A'})
        def edit2(user):
            return self.request_patch(user, {TOKEN: version, 'indicaciones': 'Edicion B'})
        statuses = self.race([edit1, edit2])
        self.assertTrue(all(x in (200, 409) for x in statuses), statuses)
        self.assertLessEqual(statuses.count(200), 1, statuses)
        self.recipe.refresh_from_db()
        if statuses.count(200) == 0:
            # SQLite puede rechazar ambas escrituras al promover bloqueos de
            # lectura. No hay pérdida: la versión original permite reintentar.
            self.assertEqual(connection.vendor, 'sqlite')
            self.assertEqual(self.recipe.fecha_actualizacion.isoformat(), version)
            self.assertEqual(self.request_patch(self.fisio, {TOKEN: version, 'indicaciones': 'Reintento'}), 200)
        else:
            self.assertEqual(self.recipe.indicaciones, 'Edicion A' if statuses[0] == 200 else 'Edicion B')
        self.assertEqual(self.request_patch(self.fisio, {TOKEN: version, 'indicaciones': 'Obsoleta'}), 409)

    def test_cierre_concurrente_postgresql(self):
        if connection.vendor != 'postgresql':
            self.skipTest('Bloqueos de fila PostgreSQL: ejecutar en motor PostgreSQL de pruebas.')
        from consultas.api_views import consulta_finalizar
        Consulta.objects.filter(pk=self.consulta.pk).update(valoracion_inicial='Prueba ficticia', diagnostico='Prueba ficticia')
        version = self.recipe.fecha_actualizacion.isoformat()
        def edit(user):
            return self.request_patch(user, {TOKEN: version, 'indicaciones': 'Edicion concurrente'})
        def close(user):
            request = RequestFactory().post('/api/v1/consultas/finalizar/', data=json.dumps({'costoFinal': '350.00'}), content_type='application/json')
            request.user = user
            request._dont_enforce_csrf_checks = True
            return consulta_finalizar(request, self.consulta.pk).status_code
        edit_status, close_status = self.race([edit, close])
        self.assertEqual(close_status, 200)
        self.assertIn(edit_status, (200, 409))
        self.recipe.refresh_from_db()
        self.consulta.refresh_from_db()
        self.assertIsNotNone(self.consulta.fecha_finalizacion)
        self.assertLessEqual(self.recipe.fecha_actualizacion, self.consulta.fecha_finalizacion)
        self.assertEqual(self.request_patch(self.fisio, {TOKEN: self.recipe.fecha_actualizacion.isoformat(), 'indicaciones': 'No guardar'}), 409)
