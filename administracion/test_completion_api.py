import json
from decimal import Decimal
from datetime import time

from django.contrib.auth import get_user_model
from django.test import Client
from django.utils import timezone

from calificaciones.models import Calificacion
from citas.models import Cita
from citas.tests import DatosCitas
from notificaciones.models import Notificacion
from usuarios.models import PerfilUsuario


class CompletionApiTests(DatosCitas):
    notices = '/api/v1/notificaciones/'
    ratings = '/api/v1/calificaciones/me/'
    report = '/api/v1/reportes/resumen/'

    def setUp(self):
        self.own = Notificacion.objects.create(usuario=self.paciente.usuario, titulo='Propia', mensaje='Mensaje propio')
        self.other = Notificacion.objects.create(usuario=self.otro_paciente.usuario, titulo='Ajena', mensaje='NO MOSTRAR')
        self.done = self.crear_cita(fecha=self.fecha_pasada, estado=Cita.Estado.FINALIZADA, costo_final=Decimal('425.35'), observaciones='NOTA PRIVADA')
        self.other_done = self.crear_cita(fecha=self.fecha_pasada, paciente=self.otro_paciente, fisioterapeuta=self.otro_fisio, estado=Cita.Estado.FINALIZADA, costo_final=Decimal('100.25'))
        self.pending = self.crear_cita()
        self.missing = self.crear_cita(fecha=self.fecha_pasada, hora=time(12), estado=Cita.Estado.FINALIZADA, costo_final=None)

    def post(self, path, data=None):
        return self.client.post(path, data=json.dumps({} if data is None else data), content_type='application/json')

    def rate(self, cita, data=None):
        return self.post(f'/api/v1/citas/{cita.pk}/calificacion/', {'puntuacion': 5, 'comentario': 'Bien'} if data is None else data)

    def test_anonymous_and_role_restrictions(self):
        for url in (self.notices, self.ratings, self.report):
            self.assertEqual(self.client.get(url).status_code, 401)
        for user in (self.admin, self.recepcionista, self.usuario_fisio):
            self.client.force_login(user)
            self.assertEqual(self.client.get(self.notices).status_code, 200)
            self.assertEqual(self.client.get(self.ratings).status_code, 403)
            self.assertEqual(self.rate(self.done).status_code, 403)
            self.assertEqual(self.client.get(self.report).status_code, 200 if user == self.admin else 403)
        self.client.force_login(self.usuario_paciente)
        self.assertEqual(self.client.get(self.report).status_code, 403)

    def test_notifications_own_and_private_cache(self):
        self.client.force_login(self.usuario_paciente)
        response = self.client.get(self.notices)
        self.assertEqual(response.status_code, 200)
        self.assertIn('no-store', response['Cache-Control'])
        self.assertEqual(response.json()['userId'], str(self.usuario_paciente.pk))
        self.assertEqual(response.json()['unreadCount'], 1)
        self.assertEqual([r['id'] for r in response.json()['items']], [str(self.own.pk)])
        self.assertNotIn('NO MOSTRAR', str(response.json()))
        self.assertEqual(self.client.get(self.notices, {'userId':self.otro_usuario_paciente.pk}).status_code, 400)

    def test_notifications_superuser_without_profile_has_empty_inbox(self):
        user = get_user_model().objects.create_superuser(username='super_notices')
        self.client.force_login(user)
        response = self.client.get(self.notices)
        self.assertEqual(response.status_code, 200)
        self.assertIn('no-store', response['Cache-Control'])
        self.assertEqual(response.json(), {
            'mode': 'api', 'userId': str(user.pk), 'role': 'ADMINISTRADOR',
            'unreadCount': 0, 'items': [],
        })
        self.assertEqual(self.client.get(self.notices, {'userId': self.otro_usuario_paciente.pk}).status_code, 400)
        self.assertEqual(self.post(f'{self.notices}{self.other.pk}/leer/').status_code, 404)
        response = self.post(f'{self.notices}leer-todas/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['updated'], 0)
        self.assertEqual(response.json()['unreadCount'], 0)
        self.assertFalse(PerfilUsuario.objects.filter(usuario=user).exists())
        self.own.refresh_from_db()
        self.other.refresh_from_db()
        self.assertFalse(self.own.leida)
        self.assertFalse(self.other.leida)

    def test_notifications_profileless_regular_and_inactive_superuser_denied(self):
        user = get_user_model().objects.create_user(username='ordinary_notices')
        superuser = get_user_model().objects.create_superuser(username='inactive_super_notices')
        PerfilUsuario.objects.create(usuario=superuser, rol=PerfilUsuario.Rol.ADMINISTRADOR, activo=False)
        for account in (user, superuser):
            self.client.force_login(account)
            self.assertEqual(self.client.get(self.notices).status_code, 403)
            self.assertEqual(self.post(f'{self.notices}leer-todas/').status_code, 403)
            self.assertEqual(self.post(f'{self.notices}{self.other.pk}/leer/').status_code, 403)

    def test_notifications_own_mark_read_idempotent(self):
        self.client.force_login(self.usuario_paciente)
        url = f'{self.notices}{self.own.pk}/leer/'
        self.assertEqual(self.client.get(url).status_code, 405)
        self.assertEqual(self.post(url, {'leida':False}).status_code, 400)
        first = self.post(url)
        self.assertEqual(first.status_code, 200)
        self.assertTrue(first.json()['item']['leida'])
        self.assertEqual(first.json()['unreadCount'], 0)
        self.assertEqual(self.post(url).json()['item']['fecha_lectura'], first.json()['item']['fecha_lectura'])
        self.own.refresh_from_db()
        self.assertTrue(self.own.leida)
        self.assertIsNotNone(self.own.fecha_lectura)

    def test_notifications_foreign_and_bulk(self):
        self.client.force_login(self.usuario_paciente)
        self.assertEqual(self.post(f'{self.notices}{self.other.pk}/leer/').status_code, 404)
        self.assertEqual(self.post(f'{self.notices}leer-todas/').json()['updated'], 1)
        self.assertEqual(self.post(f'{self.notices}leer-todas/').json()['updated'], 0)
        self.other.refresh_from_db()
        self.assertFalse(self.other.leida)

    def test_inactive_profile_and_patient(self):
        self.client.force_login(self.usuario_paciente)
        self.paciente.activo = False
        self.paciente.save(update_fields=['activo'])
        self.assertEqual(self.client.get(self.ratings).status_code, 403)
        self.assertEqual(self.rate(self.done).status_code, 403)
        self.paciente.usuario.activo = False
        self.paciente.usuario.save(update_fields=['activo'])
        self.assertEqual(self.client.get(self.notices).status_code, 403)

    def test_ratings_list_own_completed_and_create_persist(self):
        self.client.force_login(self.usuario_paciente)
        result = self.client.get(self.ratings)
        self.assertEqual(result.status_code, 200)
        self.assertEqual({r['appointmentId'] for r in result.json()['items']}, {str(self.done.pk), str(self.missing.pk)})
        self.assertNotIn('NOTA PRIVADA', str(result.json()))
        self.assertEqual(self.rate(self.done).status_code, 201)
        rating = Calificacion.objects.get(cita=self.done)
        self.assertEqual((rating.puntuacion, rating.comentario), (5, 'Bien'))
        row = next(r for r in self.client.get(self.ratings).json()['items'] if r['appointmentId'] == str(self.done.pk))
        self.assertEqual(row['calificacion']['puntuacion'], 5)

    def test_ratings_foreign_non_finalized_duplicate(self):
        self.client.force_login(self.usuario_paciente)
        self.assertEqual(self.rate(self.other_done).status_code, 404)
        self.assertEqual(self.rate(self.pending).status_code, 409)
        self.assertEqual(self.rate(self.done).status_code, 201)
        self.assertEqual(self.rate(self.done, {'puntuacion':1, 'comentario':'No'}).status_code, 409)
        self.assertEqual(Calificacion.objects.get(cita=self.done).puntuacion, 5)
        self.assertEqual(Calificacion.objects.count(), 1)

    def test_ratings_bad_inputs_and_method(self):
        self.client.force_login(self.usuario_paciente)
        for data in ({}, {'puntuacion':True}, {'puntuacion':6}, {'puntuacion':4.0}, {'puntuacion':3,'comentario':'x'*501}, {'puntuacion':3,'comentario':'\x00'}, {'puntuacion':3,'cita_id':self.other_done.pk}):
            self.assertEqual(self.rate(self.done, data).status_code, 400, data)
        self.assertEqual(self.client.get(f'/api/v1/citas/{self.done.pk}/calificacion/').status_code, 405)
        self.assertFalse(Calificacion.objects.exists())

    def test_report_final_cost_counts_and_no_private_data(self):
        self.client.force_login(self.admin)
        Calificacion.objects.create(cita=self.done, puntuacion=4, comentario='COMENTARIO PRIVADO')
        response = self.client.get(self.report)
        self.assertEqual(response.status_code, 200)
        item = response.json()['item']
        self.assertEqual(item['totalFinalCompletedCents'], 52560)
        self.assertEqual(item['completedWithoutFinalCost'], 1)
        self.assertEqual(item['appointments'], 4)
        self.assertEqual(item['statusCounts']['FINALIZADA'], 3)
        self.assertEqual(item['statusCounts']['PROGRAMADA'], 1)
        self.assertEqual(item['averageRating'], 4)
        self.assertEqual(item['ratingsCount'], 1)
        self.assertNotIn('PRIVADO', str(item))
        self.assertEqual(self.client.get(self.report, {'role':'PACIENTE'}).status_code, 400)

    def test_report_no_ratings_and_inactive_catalog(self):
        self.client.force_login(self.admin)
        self.paciente.activo = False
        self.paciente.save(update_fields=['activo'])
        self.otro_servicio.activo = False
        self.otro_servicio.save(update_fields=['activo'])
        item = self.client.get(self.report).json()['item']
        self.assertEqual(item['patients'], 1)
        self.assertEqual(item['services'], 1)
        self.assertEqual(item['ratingsCount'], 0)
        self.assertIsNone(item['averageRating'])

    def test_mutations_require_csrf(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.usuario_paciente)
        for path, data in ((f'{self.notices}{self.own.pk}/leer/', {}), (f'{self.notices}leer-todas/', {}), (f'/api/v1/citas/{self.done.pk}/calificacion/', {'puntuacion':5})):
            self.assertEqual(client.post(path, data=json.dumps(data), content_type='application/json').status_code, 403)
        self.own.refresh_from_db()
        self.assertFalse(self.own.leida)
        self.assertFalse(Calificacion.objects.exists())
