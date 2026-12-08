from datetime import time, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.utils import timezone
from citas.models import Cita
from citas.tests import DatosCitas


class DashboardApiTests(DatosCitas):
    url = '/api/v1/dashboard/'

    def setUp(self):
        self.now = timezone.localtime().replace(hour=9, minute=0, second=0, microsecond=0)
        self.clock = patch('administracion.dashboard_api.timezone.localtime', return_value=self.now)
        self.clock.start()
        self.addCleanup(self.clock.stop)
        self.own = self.crear_cita(fecha=self.now.date(), hora=time(9), costo_estimado=Decimal('450.50'), observaciones='PRIVADO')
        self.other = self.crear_cita(fecha=self.now.date(), hora=time(10), paciente=self.otro_paciente, fisioterapeuta=self.otro_fisio, costo_estimado=Decimal('250.25'))
        self.done = self.crear_cita(fecha=self.now.date()-timedelta(days=1), estado=Cita.Estado.FINALIZADA)
        self.crear_cita(fecha=self.now.date(), hora=time(11), estado=Cita.Estado.CANCELADA)
        self.past = self.crear_cita(fecha=self.now.date(), hora=time(8))

    def panel(self, user):
        self.client.force_login(user)
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200, response.content)
        self.assertIn('no-store', response['Cache-Control'])
        data = response.json()
        self.assertEqual(data['userId'], str(user.pk))
        self.assertEqual(data['referenceDate'], self.now.date().isoformat())
        self.assertEqual(data['referenceTime'], '09:00')
        self.assertNotIn('PRIVADO', str(data))
        for row in data['appointments'] + ([data['nextAppointment']] if data['nextAppointment'] else []):
            self.assertEqual(set(row), {'id','patientId','patientName','physiotherapistId','physiotherapistName','serviceName','date','time','status','estimatedCostCents'})
        return data

    def metrics(self, data):
        return {m['id']: m['value'] for m in data['metrics']}

    def test_admin_projection_is_not_paid_revenue(self):
        data = self.panel(self.admin)
        self.assertEqual(data['role'], 'ADMINISTRADOR')
        self.assertEqual(self.metrics(data), {'total_pacientes': 2, 'total_fisioterapeutas': 2, 'citas_hoy': 3, 'ingreso_estimado': 70075})
        self.assertEqual(len(data['appointments']), 5)
        self.assertIsNone(data['nextAppointment'])

    def test_reception_today_and_pending(self):
        data = self.panel(self.recepcionista)
        self.assertEqual(data['role'], 'RECEPCIONISTA')
        self.assertEqual(self.metrics(data), {'citas_hoy': 3, 'total_pacientes': 2, 'citas_pendientes': 2})
        self.assertEqual([a['id'] for a in data['appointments']], [str(self.past.pk), str(self.own.pk), str(self.other.pk)])

    def test_physio_only_own(self):
        data = self.panel(self.usuario_fisio)
        self.assertEqual(self.metrics(data), {'citas_hoy': 2, 'pacientes_atendidos': 1, 'citas_pendientes': 1})
        self.assertEqual(data['nextAppointment']['id'], str(self.own.pk))
        self.assertTrue(all(a['physiotherapistId'] == str(self.fisio.pk) for a in data['appointments']))

    def test_patient_only_own(self):
        data = self.panel(self.usuario_paciente)
        self.assertEqual(self.metrics(data), {'citas_pendientes': 1, 'citas_completadas': 1})
        self.assertEqual([a['id'] for a in data['appointments']], [str(self.own.pk)])
        self.assertEqual(data['nextAppointment']['id'], str(self.own.pk))
        self.assertEqual(self.panel(self.otro_usuario_paciente)['nextAppointment']['id'], str(self.other.pk))

    def test_anonymous_injection_method_and_inactive(self):
        self.assertEqual(self.client.get(self.url).status_code, 401)
        self.client.force_login(self.usuario_paciente)
        self.assertEqual(self.client.get(self.url, {'role':'ADMINISTRADOR','patientId':self.otro_paciente.pk}).status_code, 400)
        self.assertEqual(self.client.post(self.url).status_code, 405)
        self.paciente.activo = False
        self.paciente.save(update_fields=['activo'])
        self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_empty_owned_panel(self):
        Cita.objects.all().delete()
        data = self.panel(self.usuario_paciente)
        self.assertEqual(self.metrics(data), {'citas_pendientes': 0, 'citas_completadas': 0})
        self.assertEqual(data['appointments'], [])
        self.assertIsNone(data['nextAppointment'])

    def test_inactive_profile(self):
        self.client.force_login(self.admin)
        self.perfil_admin.activo = False
        self.perfil_admin.save(update_fields=['activo'])
        self.assertEqual(self.client.get(self.url).status_code, 403)
