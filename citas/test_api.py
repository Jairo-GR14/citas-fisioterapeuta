"""Pruebas de la API JSON de citas, calendario y disponibilidad.

Ejecutar: python manage.py test citas.test_api
"""

import json
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase

from .models import Cita, MotivoConsulta
from .tests import DatosCitas

User = get_user_model()


class CitasAPITests(DatosCitas):

    def setUp(self):
        super().setUp()
        self.client.force_login(self.admin)

    def json(self, method, url, data=None, client=None, **kwargs):
        return getattr(client or self.client, method)(
            url, data=json.dumps(data or {}), content_type='application/json', **kwargs,
        )

    def login(self, user):
        self.client.force_login(user)

    # =========================================================
    # LISTADO
    # =========================================================

    def test_sin_sesion_no_consulta_citas(self):
        self.client.logout()
        respuesta = self.client.get('/api/v1/citas/')
        self.assertEqual(respuesta.status_code, 401)

    def test_admin_ve_todas_las_citas_y_paciente_solo_las_suyas(self):
        cita = self.crear_cita()

        respuesta = self.client.get('/api/v1/citas/')
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(len(respuesta.json()['items']), 1)
        self.assertEqual(respuesta.json()['items'][0]['id'], str(cita.pk))
        self.assertEqual(respuesta.json()['items'][0]['status'], Cita.Estado.PROGRAMADA)
        self.assertEqual(respuesta.json()['items'][0]['estimatedCostCents'], 40000)

        self.client.force_login(self.usuario_paciente)
        respuesta = self.client.get('/api/v1/citas/')
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(len(respuesta.json()['items']), 1)

        self.client.force_login(self.usuario_fisio)
        respuesta = self.client.get('/api/v1/citas/')
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(len(respuesta.json()['items']), 1)

    def _citas_busqueda(self):
        for usuario, nombre, apellidos in (
            (self.usuario_paciente, 'Pedro', 'Perez'),
            (self.otro_usuario_paciente, 'Marta', 'Lopez'),
        ):
            usuario.first_name = nombre
            usuario.last_name = apellidos
            usuario.save(update_fields=['first_name', 'last_name'])
        propia = self.crear_cita()
        ajena = self.crear_cita(paciente=self.otro_paciente,
                               fisioterapeuta=self.otro_fisio, servicio=self.otro_servicio)
        return propia, ajena

    def test_busqueda_nombre_completo_y_filtros_citas(self):
        propia, ajena = self._citas_busqueda()
        for buscar in ('Pedro Perez', 'pedro perez', 'Pedro   Perez', 'dro Pe',
                       'Pedro', 'Perez', self.servicio.nombre):
            with self.subTest(buscar=buscar):
                respuesta = self.client.get('/api/v1/citas/', {
                    'buscar': buscar, 'fecha': self.fecha_futura.isoformat(),
                    'estado': Cita.Estado.PROGRAMADA,
                })
                self.assertEqual(respuesta.status_code, 200)
                self.assertEqual([c['id'] for c in respuesta.json()['items']], [str(propia.pk)])
        for filtros in ({'fecha': self.fecha_pasada.isoformat()}, {'estado': Cita.Estado.CANCELADA}):
            respuesta = self.client.get('/api/v1/citas/', {'buscar': 'Pedro Perez', **filtros})
            self.assertEqual(respuesta.status_code, 200)
            self.assertEqual(respuesta.json()['items'], [])
        self.client.force_login(self.recepcionista)
        respuesta = self.client.get('/api/v1/citas/', {'buscar': 'Marta Lopez'})
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual([c['id'] for c in respuesta.json()['items']], [str(ajena.pk)])

    def test_busqueda_nombre_completo_no_amplia_acceso_citas(self):
        propia, _ = self._citas_busqueda()
        for usuario in (self.usuario_paciente, self.usuario_fisio):
            self.client.force_login(usuario)
            respuesta = self.client.get('/api/v1/citas/', {'buscar': 'Marta Lopez'})
            self.assertEqual(respuesta.status_code, 200)
            self.assertEqual(respuesta.json()['items'], [])
            respuesta = self.client.get('/api/v1/citas/', {'buscar': 'Pedro Perez'})
            self.assertEqual(respuesta.status_code, 200)
            self.assertEqual([c['id'] for c in respuesta.json()['items']], [str(propia.pk)])

    # =========================================================
    # CREAR CITA
    # =========================================================

    def test_paciente_puede_reservar_cita_valida(self):
        self.client.force_login(self.usuario_paciente)
        respuesta = self.json('post', '/api/v1/citas/', {
            'patientId': str(self.paciente.pk),
            'physiotherapistId': str(self.fisio.pk),
            'serviceId': str(self.servicio.pk),
            'motivo': str(self.motivo.pk),
            'date': self.fecha_futura.isoformat(),
            'time': '10:00',
        })
        self.assertEqual(respuesta.status_code, 201)
        item = respuesta.json()['item']
        self.assertEqual(item['status'], Cita.Estado.PROGRAMADA)
        self.assertEqual(item['duracion_minutos'], 60)
        self.assertEqual(item['serviceName'], self.servicio.nombre)

        cita = Cita.objects.get()
        self.assertEqual(cita.paciente_id, self.paciente.pk)
        self.assertEqual(cita.fisioterapeuta_id, self.fisio.pk)
        self.assertEqual(cita.estado, Cita.Estado.PROGRAMADA)
        self.assertEqual(cita.costo_estimado, self.servicio.precio_base)

    def test_paciente_no_puede_reservar_cita_pasada(self):
        self.client.force_login(self.usuario_paciente)
        respuesta = self.json('post', '/api/v1/citas/', {
            'patientId': str(self.paciente.pk),
            'physiotherapistId': str(self.fisio.pk),
            'serviceId': str(self.servicio.pk),
            'motivo': str(self.motivo.pk),
            'date': self.fecha_pasada.isoformat(),
            'time': '10:00',
        })
        self.assertEqual(respuesta.status_code, 400)

    def test_paciente_no_puede_reservar_horario_ocupado(self):
        self.crear_cita()
        self.client.force_login(self.usuario_paciente)
        respuesta = self.json('post', '/api/v1/citas/', {
            'patientId': str(self.paciente.pk),
            'physiotherapistId': str(self.fisio.pk),
            'serviceId': str(self.servicio.pk),
            'motivo': str(self.motivo.pk),
            'date': self.fecha_futura.isoformat(),
            'time': '10:00',
        })
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(Cita.objects.count(), 1)

    def test_paciente_no_puede_reservar_a_paciente_ajeno(self):
        self.client.force_login(self.usuario_paciente)
        respuesta = self.json('post', '/api/v1/citas/', {
            'patientId': str(self.otro_paciente.pk),
            'physiotherapistId': str(self.fisio.pk),
            'serviceId': str(self.servicio.pk),
            'motivo': str(self.motivo.pk),
            'date': self.fecha_futura.isoformat(),
            'time': '10:00',
        })
        self.assertEqual(respuesta.status_code, 201)
        cita = Cita.objects.get()
        self.assertEqual(cita.paciente_id, self.paciente.pk)

    # =========================================================
    # DETALLE
    # =========================================================

    def test_paciente_no_ve_detalle_ajeno(self):
        ajena = self.crear_cita(paciente=self.otro_paciente)
        self.client.force_login(self.usuario_paciente)
        respuesta = self.client.get(f'/api/v1/citas/{ajena.pk}/')
        self.assertEqual(respuesta.status_code, 404)

    # =========================================================
    # EDITAR / REPROGRAMAR
    # =========================================================

    def test_reprogramar_cita_cambiando_servicio_reinicia_programada(self):
        cita = self.crear_cita(estado=Cita.Estado.CONFIRMADA)

        respuesta = self.json('patch', f'/api/v1/citas/{cita.pk}/', {
            'serviceId': str(self.otro_servicio.pk),
            'date': self.fecha_futura.isoformat(),
            'time': '12:00',
            'motivo': str(self.motivo.pk),
        })
        self.assertEqual(respuesta.status_code, 200)
        cita.refresh_from_db()
        self.assertEqual(cita.estado, Cita.Estado.PROGRAMADA)
        self.assertEqual(cita.servicio_id, self.otro_servicio.pk)
        self.assertEqual(cita.costo_estimado, self.otro_servicio.precio_base)

    # =========================================================
    # ESTADO
    # =========================================================

    def test_transiciones_de_estado_validas_y_conflito(self):
        cita = self.crear_cita()

        respuesta = self.json('patch', f'/api/v1/citas/{cita.pk}/estado/', {
            'estado': Cita.Estado.CONFIRMADA,
        })
        self.assertEqual(respuesta.status_code, 200)
        cita.refresh_from_db()
        self.assertEqual(cita.estado, Cita.Estado.CONFIRMADA)

        respuesta = self.json('patch', f'/api/v1/citas/{cita.pk}/estado/', {
            'estado': Cita.Estado.CONFIRMADA,
        })
        self.assertEqual(respuesta.status_code, 409)

        respuesta = self.json('patch', f'/api/v1/citas/{cita.pk}/estado/', {
            'estado': Cita.Estado.CANCELADA,
            'motivo_cancelacion': 'cambio_horario',
        })
        self.assertEqual(respuesta.status_code, 200)
        cita.refresh_from_db()
        self.assertEqual(cita.estado, Cita.Estado.CANCELADA)
        self.assertIn('Cambio de horario', cita.motivo_cancelacion)

        respuesta = self.json('patch', f'/api/v1/citas/{cita.pk}/estado/', {
            'estado': Cita.Estado.CANCELADA,
            'motivo_cancelacion': 'inventado',
        })
        self.assertEqual(respuesta.status_code, 400)

    def test_patch_estado_rechaza_inicio_y_cierre_clinicos(self):
        cita = self.crear_cita(estado=Cita.Estado.CONFIRMADA)

        respuesta = self.json('patch', f'/api/v1/citas/{cita.pk}/estado/', {
            'estado': Cita.Estado.EN_PROCESO,
        })
        self.assertEqual(respuesta.status_code, 409)
        self.assertEqual(respuesta.json()['error']['code'], 'CONFLICT')
        cita.refresh_from_db()
        self.assertEqual(cita.estado, Cita.Estado.CONFIRMADA)

        cita.estado = Cita.Estado.EN_PROCESO
        cita.save(update_fields=['estado'])

        respuesta = self.json('patch', f'/api/v1/citas/{cita.pk}/estado/', {
            'estado': Cita.Estado.FINALIZADA,
        })
        self.assertEqual(respuesta.status_code, 409)
        self.assertEqual(respuesta.json()['error']['code'], 'CONFLICT')
        cita.refresh_from_db()
        self.assertEqual(cita.estado, Cita.Estado.EN_PROCESO)
        self.assertIsNone(cita.costo_final)

    def test_fisioterapeuta_no_puede_confirmar_cita(self):
        cita = self.crear_cita()
        self.client.force_login(self.usuario_fisio)
        respuesta = self.json('patch', f'/api/v1/citas/{cita.pk}/estado/', {
            'estado': Cita.Estado.CONFIRMADA,
        })
        self.assertEqual(respuesta.status_code, 403)

    # =========================================================
    # CALENDARIO Y DISPONIBILIDAD
    # =========================================================

    def test_calendario_devuelve_eventos_y_rechaza_intervalo_invalido(self):
        cita = self.crear_cita()

        respuesta = self.client.get('/api/v1/citas/calendario/', {
            'start': (self.fecha_futura - timedelta(days=1)).isoformat(),
            'end': (self.fecha_futura + timedelta(days=1)).isoformat(),
        })
        self.assertEqual(respuesta.status_code, 200)
        eventos = respuesta.json()['items']
        self.assertEqual(len(eventos), 1)
        self.assertEqual(eventos[0]['id'], str(cita.pk))

        respuesta = self.client.get('/api/v1/citas/calendario/', {'start': 'no-valida', 'end': 'tampoco'})
        self.assertEqual(respuesta.status_code, 400)

    def test_disponibilidad_devuelve_slots_y_rechaza_fecha_pasada(self):
        respuesta = self.client.get('/api/v1/citas/disponibilidad/', {
            'servicio': str(self.servicio.pk),
            'fisioterapeuta': str(self.fisio.pk),
            'fecha': self.fecha_futura.isoformat(),
        })
        self.assertEqual(respuesta.status_code, 200)
        self.assertTrue(respuesta.json()['ok'])
        self.assertIn('10:00', respuesta.json()['items'])

        respuesta = self.client.get('/api/v1/citas/disponibilidad/', {
            'servicio': str(self.servicio.pk),
            'fisioterapeuta': str(self.fisio.pk),
            'fecha': self.fecha_pasada.isoformat(),
        })
        self.assertEqual(respuesta.status_code, 400)
