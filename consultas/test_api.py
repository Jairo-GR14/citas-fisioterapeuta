"""Pruebas de la API JSON de consultas clínicas.

Ejecutar: python manage.py test consultas.test_api

Las rutas se prueban contra el URLconf real, montado en ``config/urls.py``
bajo ``/api/v1/consultas/``.
"""

import json
from datetime import time, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone

from citas.models import Cita, MotivoConsulta
from fisioterapeutas.models import Fisioterapeuta
from pacientes.models import Paciente
from precios.models import Servicio
from usuarios.models import PerfilUsuario

from .models import Consulta

User = get_user_model()


class ConsultasAPITests(TestCase):

    @classmethod
    def setUpTestData(cls):
        def crear_usuario(nombre, rol):
            usuario = User.objects.create_user(
                username=nombre,
                password='Prueba12345!',
            )
            perfil = PerfilUsuario.objects.create(
                usuario=usuario,
                rol=rol,
            )
            return usuario, perfil

        cls.admin, cls.perfil_admin = crear_usuario(
            'admin_consultas_api',
            PerfilUsuario.Rol.ADMINISTRADOR,
        )
        cls.recepcion, _ = crear_usuario(
            'recepcion_consultas_api',
            PerfilUsuario.Rol.RECEPCIONISTA,
        )

        cls.fisio_user, perfil_fisio = crear_usuario(
            'fisio_consultas_api',
            PerfilUsuario.Rol.FISIOTERAPEUTA,
        )
        cls.fisio = Fisioterapeuta.objects.create(usuario=perfil_fisio)

        cls.otro_fisio_user, perfil_otro_fisio = crear_usuario(
            'otro_fisio_consultas_api',
            PerfilUsuario.Rol.FISIOTERAPEUTA,
        )
        cls.otro_fisio = Fisioterapeuta.objects.create(
            usuario=perfil_otro_fisio,
        )

        cls.paciente_user, perfil_paciente = crear_usuario(
            'paciente_consultas_api',
            PerfilUsuario.Rol.PACIENTE,
        )
        cls.paciente = Paciente.objects.create(usuario=perfil_paciente)

        cls.otro_paciente_user, perfil_otro_paciente = crear_usuario(
            'otro_paciente_consultas_api',
            PerfilUsuario.Rol.PACIENTE,
        )
        cls.otro_paciente = Paciente.objects.create(
            usuario=perfil_otro_paciente,
        )

        cls.servicio = Servicio.objects.create(
            nombre='Valoración API',
            precio_base=Decimal('400.00'),
        )
        cls.motivo = MotivoConsulta.objects.create(
            nombre='Dolor muscular API',
        )

    # =====================================================
    # AUXILIARES
    # =====================================================

    def json(self, method, url, data=None, **kwargs):
        return getattr(self.client, method)(
            url,
            data=json.dumps(data or {}),
            content_type='application/json',
            **kwargs,
        )

    def crear_cita(
        self,
        fisio=None,
        paciente=None,
        estado=Cita.Estado.CONFIRMADA,
        fecha=None,
        hora=time(10, 0),
    ):
        return Cita.objects.create(
            paciente=paciente or self.paciente,
            fisioterapeuta=fisio or self.fisio,
            servicio=self.servicio,
            motivo=self.motivo,
            fecha=fecha or (timezone.localdate() - timedelta(days=1)),
            hora=hora,
            estado=estado,
            costo_estimado=Decimal('400.00'),
        )

    def crear_consulta(
        self,
        cita,
        valoracion='Valoración de prueba',
        diagnostico='Diagnóstico de prueba',
    ):
        cita.estado = Cita.Estado.EN_PROCESO
        cita.save(update_fields=['estado'])
        return Consulta.objects.create(
            cita=cita,
            fecha_inicio=timezone.now(),
            valoracion_inicial=valoracion,
            diagnostico=diagnostico,
        )

    # =====================================================
    # SESION Y PERMISOS DE LECTURA
    # =====================================================

    def test_sin_sesion_devuelve_401(self):
        respuesta = self.client.get('/api/v1/consultas/')
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta.json()['error']['code'], 'UNAUTHENTICATED')

    def test_ruta_api_montada_en_urlconf_global(self):
        self.assertEqual(
            reverse('api_consultas:api_consultas'),
            '/api/v1/consultas/',
        )
        respuesta = self.client.get('/api/v1/consultas/')
        self.assertEqual(respuesta.status_code, 401)

    def test_recepcion_sin_acceso_clinico(self):
        consulta = self.crear_consulta(self.crear_cita())
        self.client.force_login(self.recepcion)

        respuesta = self.client.get('/api/v1/consultas/')
        self.assertEqual(respuesta.status_code, 403)

        respuesta = self.client.get(
            f'/api/v1/consultas/{consulta.pk}/'
        )
        self.assertEqual(respuesta.status_code, 403)

    def test_admin_lista_metadatos_sin_notas_clinicas(self):
        consulta = self.crear_consulta(self.crear_cita())
        self.client.force_login(self.admin)

        respuesta = self.client.get('/api/v1/consultas/')
        self.assertEqual(respuesta.status_code, 200)
        item = respuesta.json()['items'][0]
        self.assertEqual(item['id'], str(consulta.pk))
        self.assertTrue(item['clinicalNotesRestricted'])
        self.assertNotIn('diagnostico', item)
        self.assertNotIn('valoracionInicial', item)
        self.assertNotIn('informacionAtencion', item)
        self.assertNotIn('observaciones', item)

        respuesta = self.client.get(
            f'/api/v1/consultas/{consulta.pk}/'
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertNotIn('diagnostico', respuesta.json()['item'])

    def test_paciente_solo_sus_consultas_y_sin_diagnostico(self):
        propia = self.crear_consulta(self.crear_cita())
        ajena = self.crear_consulta(
            self.crear_cita(
                paciente=self.otro_paciente,
                hora=time(11, 0),
            )
        )
        self.client.force_login(self.paciente_user)

        respuesta = self.client.get('/api/v1/consultas/')
        self.assertEqual(respuesta.status_code, 200)
        items = respuesta.json()['items']
        self.assertEqual([item['id'] for item in items], [str(propia.pk)])
        self.assertNotIn('diagnostico', items[0])

        respuesta = self.client.get(
            f'/api/v1/consultas/{propia.pk}/'
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertNotIn('diagnostico', respuesta.json()['item'])
        self.assertNotIn('valoracionInicial', respuesta.json()['item'])

        respuesta = self.client.get(
            f'/api/v1/consultas/{ajena.pk}/'
        )
        self.assertEqual(respuesta.status_code, 404)

    def test_fisioterapeuta_solo_consultas_asignadas(self):
        propia = self.crear_consulta(self.crear_cita())
        ajena = self.crear_consulta(
            self.crear_cita(
                fisio=self.otro_fisio,
                hora=time(11, 0),
            )
        )
        self.client.force_login(self.fisio_user)

        respuesta = self.client.get('/api/v1/consultas/')
        self.assertEqual(respuesta.status_code, 200)
        items = respuesta.json()['items']
        self.assertEqual([item['id'] for item in items], [str(propia.pk)])

        respuesta = self.client.get(
            f'/api/v1/consultas/{propia.pk}/'
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(
            respuesta.json()['item']['diagnostico'],
            'Diagnóstico de prueba',
        )

        respuesta = self.client.get(
            f'/api/v1/consultas/{ajena.pk}/'
        )
        self.assertEqual(respuesta.status_code, 404)

    # =====================================================
    # INICIAR CONSULTA
    # =====================================================

    def test_iniciar_desde_cita_confirmada_pasada(self):
        cita = self.crear_cita()
        self.client.force_login(self.fisio_user)

        respuesta = self.json(
            'post',
            '/api/v1/consultas/',
            {'citaId': str(cita.pk)},
        )
        self.assertEqual(respuesta.status_code, 201)
        item = respuesta.json()['item']
        self.assertEqual(item['appointmentId'], str(cita.pk))
        self.assertEqual(item['consultationStatus'], 'EN_PROCESO')
        self.assertEqual(item['status'], Cita.Estado.EN_PROCESO)
        self.assertIn('diagnostico', item)

        cita.refresh_from_db()
        self.assertEqual(cita.estado, Cita.Estado.EN_PROCESO)
        consulta = Consulta.objects.get(cita=cita)
        self.assertIsNotNone(consulta.fecha_inicio)

    def test_no_iniciar_cita_no_confirmada(self):
        cita = self.crear_cita(estado=Cita.Estado.PROGRAMADA)
        self.client.force_login(self.fisio_user)

        respuesta = self.json(
            'post',
            '/api/v1/consultas/',
            {'citaId': str(cita.pk)},
        )
        self.assertEqual(respuesta.status_code, 409)
        self.assertFalse(Consulta.objects.filter(cita=cita).exists())
        cita.refresh_from_db()
        self.assertEqual(cita.estado, Cita.Estado.PROGRAMADA)

    def test_no_iniciar_cita_futura(self):
        cita = self.crear_cita(
            fecha=timezone.localdate() + timedelta(days=1),
        )
        self.client.force_login(self.fisio_user)

        respuesta = self.json(
            'post',
            '/api/v1/consultas/',
            {'citaId': str(cita.pk)},
        )
        self.assertEqual(respuesta.status_code, 409)
        self.assertFalse(Consulta.objects.filter(cita=cita).exists())

    def test_no_iniciar_cita_en_proceso_sin_consulta(self):
        cita = self.crear_cita(estado=Cita.Estado.EN_PROCESO)
        self.client.force_login(self.fisio_user)

        respuesta = self.json(
            'post',
            '/api/v1/consultas/',
            {'citaId': str(cita.pk)},
        )
        self.assertEqual(respuesta.status_code, 409)
        self.assertFalse(Consulta.objects.filter(cita=cita).exists())
        cita.refresh_from_db()
        self.assertEqual(cita.estado, Cita.Estado.EN_PROCESO)

    def test_no_iniciar_cita_cancelada_o_finalizada(self):
        self.client.force_login(self.fisio_user)

        for indice, estado in enumerate(
            (Cita.Estado.CANCELADA, Cita.Estado.FINALIZADA),
        ):
            cita = self.crear_cita(
                estado=estado,
                hora=time(9 + indice, 0),
            )
            respuesta = self.json(
                'post',
                '/api/v1/consultas/',
                {'citaId': str(cita.pk)},
            )
            self.assertEqual(respuesta.status_code, 409, estado)
            self.assertFalse(Consulta.objects.filter(cita=cita).exists())

    def test_no_iniciar_cita_ajena(self):
        cita = self.crear_cita(fisio=self.otro_fisio)
        self.client.force_login(self.fisio_user)

        respuesta = self.json(
            'post',
            '/api/v1/consultas/',
            {'citaId': str(cita.pk)},
        )
        self.assertEqual(respuesta.status_code, 404)
        self.assertFalse(Consulta.objects.filter(cita=cita).exists())

    def test_no_iniciar_dos_veces(self):
        cita = self.crear_cita()
        self.client.force_login(self.fisio_user)

        respuesta = self.json(
            'post', '/api/v1/consultas/', {'citaId': str(cita.pk)},
        )
        self.assertEqual(respuesta.status_code, 201)

        respuesta = self.json(
            'post', '/api/v1/consultas/', {'citaId': str(cita.pk)},
        )
        self.assertEqual(respuesta.status_code, 409)
        self.assertEqual(Consulta.objects.filter(cita=cita).count(), 1)

    def test_iniciar_requiere_json_y_cita_valida(self):
        self.client.force_login(self.fisio_user)

        respuesta = self.json('post', '/api/v1/consultas/', {})
        self.assertEqual(respuesta.status_code, 400)

        respuesta = self.client.post(
            '/api/v1/consultas/',
            data='citaId=1',
            content_type='text/plain',
        )
        self.assertEqual(respuesta.status_code, 400)

    def test_admin_y_paciente_no_inician_consulta(self):
        cita = self.crear_cita()

        for usuario in (self.admin, self.paciente_user):
            self.client.force_login(usuario)
            respuesta = self.json(
                'post',
                '/api/v1/consultas/',
                {'citaId': str(cita.pk)},
            )
            self.assertEqual(respuesta.status_code, 403)

        self.assertFalse(Consulta.objects.filter(cita=cita).exists())

    # =====================================================
    # VALORACION
    # =====================================================

    def test_registrar_y_editar_valoracion(self):
        consulta = self.crear_consulta(
            self.crear_cita(),
            valoracion='',
            diagnostico='',
        )
        self.client.force_login(self.fisio_user)
        url = f'/api/v1/consultas/{consulta.pk}/valoracion/'

        respuesta = self.json('patch', url, {
            'valoracionInicial': 'Dolor lumbar de tres días',
            'diagnostico': 'Lumbalgia mecánica',
        })
        self.assertEqual(respuesta.status_code, 200)
        consulta.refresh_from_db()
        self.assertEqual(
            consulta.valoracion_inicial,
            'Dolor lumbar de tres días',
        )
        self.assertEqual(consulta.diagnostico, 'Lumbalgia mecánica')

        respuesta = self.json('patch', url, {
            'observaciones': 'Reposo relativo una semana',
        })
        self.assertEqual(respuesta.status_code, 200)
        consulta.refresh_from_db()
        self.assertEqual(
            consulta.valoracion_inicial,
            'Dolor lumbar de tres días',
        )
        self.assertEqual(
            consulta.observaciones,
            'Reposo relativo una semana',
        )

        respuesta = self.json('patch', url, {
            'informacion_atencion': 'Terapia manual suave',
        })
        self.assertEqual(respuesta.status_code, 200)
        consulta.refresh_from_db()
        self.assertEqual(
            consulta.informacion_atencion,
            'Terapia manual suave',
        )

    def test_valoracion_rechaza_campos_invalidos(self):
        consulta = self.crear_consulta(self.crear_cita())
        self.client.force_login(self.fisio_user)
        url = f'/api/v1/consultas/{consulta.pk}/valoracion/'

        self.assertEqual(
            self.json('patch', url, {'desconocido': 'x'}).status_code,
            400,
        )
        self.assertEqual(
            self.json('patch', url, {}).status_code,
            400,
        )
        self.assertEqual(
            self.json('patch', url, {'diagnostico': ['x']}).status_code,
            400,
        )
        self.assertEqual(
            self.json('patch', url, {
                'valoracionInicial': 'a',
                'valoracion_inicial': 'b',
            }).status_code,
            400,
        )

    def test_valoracion_bloqueada_tras_finalizar(self):
        consulta = self.crear_consulta(self.crear_cita())
        self.client.force_login(self.fisio_user)

        respuesta = self.json(
            'post',
            f'/api/v1/consultas/{consulta.pk}/finalizar/',
            {'costoFinal': '400.00'},
        )
        self.assertEqual(respuesta.status_code, 200)

        respuesta = self.json(
            'patch',
            f'/api/v1/consultas/{consulta.pk}/valoracion/',
            {'observaciones': 'Cambio tardío'},
        )
        self.assertEqual(respuesta.status_code, 409)

    def test_fisio_ajeno_no_valora_ni_finaliza(self):
        consulta = self.crear_consulta(self.crear_cita())
        self.client.force_login(self.otro_fisio_user)

        respuesta = self.json(
            'patch',
            f'/api/v1/consultas/{consulta.pk}/valoracion/',
            {'observaciones': 'Intento ajeno'},
        )
        self.assertEqual(respuesta.status_code, 404)

        respuesta = self.json(
            'post',
            f'/api/v1/consultas/{consulta.pk}/finalizar/',
            {'costoFinal': '100.00'},
        )
        self.assertEqual(respuesta.status_code, 404)

        consulta.refresh_from_db()
        consulta.cita.refresh_from_db()
        self.assertIsNone(consulta.fecha_finalizacion)
        self.assertEqual(consulta.cita.estado, Cita.Estado.EN_PROCESO)

    def test_admin_y_paciente_no_valoran(self):
        consulta = self.crear_consulta(self.crear_cita())
        url = f'/api/v1/consultas/{consulta.pk}/valoracion/'

        for usuario in (self.admin, self.paciente_user):
            self.client.force_login(usuario)
            respuesta = self.json(
                'patch', url, {'observaciones': 'Intento'},
            )
            self.assertEqual(respuesta.status_code, 403)

    # =====================================================
    # FINALIZAR
    # =====================================================

    def test_finalizar_exige_valoracion_y_diagnostico(self):
        consulta = self.crear_consulta(
            self.crear_cita(),
            diagnostico='',
        )
        self.client.force_login(self.fisio_user)

        respuesta = self.json(
            'post',
            f'/api/v1/consultas/{consulta.pk}/finalizar/',
            {'costoFinal': '400.00'},
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(
            respuesta.json()['error']['code'],
            'VALIDATION_ERROR',
        )

        consulta.cita.refresh_from_db()
        self.assertEqual(
            consulta.cita.estado,
            Cita.Estado.EN_PROCESO,
        )
        self.assertIsNone(consulta.cita.costo_final)

    def test_finalizar_registra_costo_y_estado(self):
        consulta = self.crear_consulta(self.crear_cita())
        self.client.force_login(self.fisio_user)

        respuesta = self.json(
            'post',
            f'/api/v1/consultas/{consulta.pk}/finalizar/',
            {'costoFinal': '450.50'},
        )
        self.assertEqual(respuesta.status_code, 200)
        item = respuesta.json()['item']
        self.assertEqual(item['consultationStatus'], 'FINALIZADA')
        self.assertEqual(item['finalCostCents'], 45050)

        consulta.refresh_from_db()
        consulta.cita.refresh_from_db()
        self.assertIsNotNone(consulta.fecha_finalizacion)
        self.assertEqual(
            consulta.cita.costo_final,
            Decimal('450.50'),
        )
        self.assertEqual(
            consulta.cita.estado,
            Cita.Estado.FINALIZADA,
        )

    def test_finalizar_acepta_cents(self):
        consulta = self.crear_consulta(self.crear_cita())
        self.client.force_login(self.fisio_user)

        respuesta = self.json(
            'post',
            f'/api/v1/consultas/{consulta.pk}/finalizar/',
            {'costoFinalCents': 45050},
        )
        self.assertEqual(respuesta.status_code, 200)
        consulta.cita.refresh_from_db()
        self.assertEqual(
            consulta.cita.costo_final,
            Decimal('450.50'),
        )

    def test_finalizar_acepta_costo_cero(self):
        consulta = self.crear_consulta(self.crear_cita())
        self.client.force_login(self.fisio_user)

        respuesta = self.json(
            'post',
            f'/api/v1/consultas/{consulta.pk}/finalizar/',
            {'costoFinal': '0.00'},
        )
        self.assertEqual(respuesta.status_code, 200)
        consulta.cita.refresh_from_db()
        self.assertEqual(consulta.cita.costo_final, Decimal('0.00'))

    def test_finalizar_rechaza_costo_invalido(self):
        consulta = self.crear_consulta(self.crear_cita())
        self.client.force_login(self.fisio_user)
        url = f'/api/v1/consultas/{consulta.pk}/finalizar/'

        for payload in (
            {},
            {'costoFinal': '-5.00'},
            {'costoFinal': '1.234'},
            {'costoFinal': '10.00', 'costoFinalCents': 1000},
            {'costoFinalCents': '1000'},
        ):
            respuesta = self.json('post', url, payload)
            self.assertEqual(respuesta.status_code, 400, payload)

        consulta.cita.refresh_from_db()
        self.assertEqual(
            consulta.cita.estado,
            Cita.Estado.EN_PROCESO,
        )
        self.assertIsNone(consulta.cita.costo_final)

    def test_no_finalizar_dos_veces(self):
        consulta = self.crear_consulta(self.crear_cita())
        self.client.force_login(self.fisio_user)
        url = f'/api/v1/consultas/{consulta.pk}/finalizar/'

        respuesta = self.json('post', url, {'costoFinal': '400.00'})
        self.assertEqual(respuesta.status_code, 200)

        respuesta = self.json('post', url, {'costoFinal': '900.00'})
        self.assertEqual(respuesta.status_code, 409)

        consulta.cita.refresh_from_db()
        self.assertEqual(
            consulta.cita.costo_final,
            Decimal('400.00'),
        )

    def test_finalizar_rechaza_cita_no_en_proceso(self):
        cita = self.crear_cita(estado=Cita.Estado.CONFIRMADA)
        consulta = Consulta.objects.create(
            cita=cita,
            fecha_inicio=timezone.now(),
            valoracion_inicial='Valoración',
            diagnostico='Diagnóstico',
        )
        self.client.force_login(self.fisio_user)

        respuesta = self.json(
            'post',
            f'/api/v1/consultas/{consulta.pk}/finalizar/',
            {'costoFinal': '400.00'},
        )
        self.assertEqual(respuesta.status_code, 409)

        consulta.refresh_from_db()
        cita.refresh_from_db()
        self.assertIsNone(consulta.fecha_finalizacion)
        self.assertIsNone(cita.costo_final)
        self.assertEqual(cita.estado, Cita.Estado.CONFIRMADA)

    def test_flujo_completo_y_cierre_no_repetible(self):
        cita = self.crear_cita()
        self.client.force_login(self.fisio_user)

        respuesta = self.json(
            'post',
            '/api/v1/consultas/',
            {'citaId': str(cita.pk)},
        )
        self.assertEqual(respuesta.status_code, 201)
        consulta_id = respuesta.json()['item']['id']

        # La vía administrativa de citas ya no puede finalizar la cita.
        respuesta = self.json(
            'patch',
            f'/api/v1/citas/{cita.pk}/estado/',
            {'estado': Cita.Estado.FINALIZADA},
        )
        self.assertEqual(respuesta.status_code, 409)
        cita.refresh_from_db()
        self.assertEqual(cita.estado, Cita.Estado.EN_PROCESO)

        respuesta = self.json(
            'patch',
            f'/api/v1/consultas/{consulta_id}/valoracion/',
            {
                'valoracionInicial': 'Dolor cervical',
                'diagnostico': 'Cervicalgia',
            },
        )
        self.assertEqual(respuesta.status_code, 200)

        respuesta = self.json(
            'post',
            f'/api/v1/consultas/{consulta_id}/finalizar/',
            {'costoFinal': '380.00'},
        )
        self.assertEqual(respuesta.status_code, 200)

        cita.refresh_from_db()
        self.assertEqual(cita.estado, Cita.Estado.FINALIZADA)
        self.assertEqual(cita.costo_final, Decimal('380.00'))

        respuesta = self.json(
            'post',
            f'/api/v1/consultas/{consulta_id}/finalizar/',
            {'costoFinal': '1.00'},
        )
        self.assertEqual(respuesta.status_code, 409)

        respuesta = self.json(
            'post',
            '/api/v1/consultas/',
            {'citaId': str(cita.pk)},
        )
        self.assertEqual(respuesta.status_code, 409)
        self.assertEqual(Consulta.objects.filter(cita=cita).count(), 1)

    def test_admin_recepcion_y_paciente_no_finalizan(self):
        consulta = self.crear_consulta(self.crear_cita())
        url = f'/api/v1/consultas/{consulta.pk}/finalizar/'

        for usuario in (
            self.admin,
            self.recepcion,
            self.paciente_user,
        ):
            self.client.force_login(usuario)
            respuesta = self.json(
                'post', url, {'costoFinal': '400.00'},
            )
            self.assertEqual(respuesta.status_code, 403)

        consulta.cita.refresh_from_db()
        self.assertEqual(
            consulta.cita.estado,
            Cita.Estado.EN_PROCESO,
        )

    # =====================================================
    # METODOS Y DETALLE
    # =====================================================

    def test_metodo_no_permitido(self):
        consulta = self.crear_consulta(self.crear_cita())
        self.client.force_login(self.fisio_user)

        respuesta = self.json(
            'post',
            f'/api/v1/consultas/{consulta.pk}/',
            {},
        )
        self.assertEqual(respuesta.status_code, 405)
        self.assertIn('GET', respuesta['Allow'])

        respuesta = self.client.get(
            f'/api/v1/consultas/{consulta.pk}/valoracion/'
        )
        self.assertEqual(respuesta.status_code, 405)

    def test_detalle_inexistente(self):
        self.client.force_login(self.fisio_user)
        respuesta = self.client.get('/api/v1/consultas/9999/')
        self.assertEqual(respuesta.status_code, 404)
