"""Prueba PostgreSQL: dos ediciones simultaneas del progreso clinico.

Archivo exclusivo de Kevin. Se descubre automaticamente con `manage.py test`.
"""

import json
from concurrent.futures import ThreadPoolExecutor
from datetime import date, time
from decimal import Decimal
from threading import Barrier

from django.contrib.auth import get_user_model
from django.db import close_old_connections, connection, connections
from django.test import RequestFactory, TransactionTestCase
from django.utils import timezone

from citas.models import Cita, MotivoConsulta
from consultas.models import Consulta
from fisioterapeutas.models import Fisioterapeuta
from pacientes.models import Paciente
from precios.models import Servicio
from usuarios.models import PerfilUsuario

from .api_views import progreso_consulta
from .models import Progreso


class ProgresoConcurrenciaPostgreSQLTests(TransactionTestCase):
    """Usa dos hilos, cada uno con su conexion a PostgreSQL."""

    def setUp(self):
        if connection.vendor != "postgresql":
            self.skipTest("Prueba de concurrencia real reservada a PostgreSQL.")

        Usuario = get_user_model()
        usuario = Usuario.objects.create_user(
            username="fisio_race_progreso_kevin",
            password="Prueba12345!",
        )
        perfil = PerfilUsuario.objects.create(
            usuario=usuario,
            rol=PerfilUsuario.Rol.FISIOTERAPEUTA,
        )
        fisio = Fisioterapeuta.objects.create(usuario=perfil)

        usuario_paciente = Usuario.objects.create_user(
            username="paciente_race_progreso_kevin",
            password="Prueba12345!",
        )
        perfil_paciente = PerfilUsuario.objects.create(
            usuario=usuario_paciente,
            rol=PerfilUsuario.Rol.PACIENTE,
        )
        paciente = Paciente.objects.create(usuario=perfil_paciente)

        servicio = Servicio.objects.create(
            nombre="Servicio concurrencia progreso Kevin",
            precio_base=Decimal("400.00"),
        )
        motivo = MotivoConsulta.objects.create(
            nombre="Motivo concurrencia progreso Kevin",
        )
        cita = Cita.objects.create(
            paciente=paciente,
            fisioterapeuta=fisio,
            servicio=servicio,
            motivo=motivo,
            fecha=date(2026, 11, 13),
            hora=time(10, 0),
            estado=Cita.Estado.EN_PROCESO,
            costo_estimado=Decimal("400.00"),
        )
        consulta = Consulta.objects.create(
            cita=cita,
            fecha_inicio=timezone.now(),
        )
        self.progreso = Progreso.objects.create(
            consulta=consulta,
            movilidad="Movilidad inicial",
            nivel_dolor=5,
        )
        self.consulta_id = consulta.pk
        self.usuario_id = usuario.pk

    def test_dos_ediciones_simultaneas_no_pierden_datos(self):
        revision = self.progreso.fecha_actualizacion.isoformat()
        barrera = Barrier(2, timeout=20)

        def editar(dolor):
            close_old_connections()
            try:
                usuario = get_user_model().objects.get(pk=self.usuario_id)
                usuario.perfil
                barrera.wait()
                peticion = RequestFactory().patch(
                    f"/api/v1/consultas/{self.consulta_id}/progreso/",
                    data=json.dumps({
                        "nivel_dolor": dolor,
                        "expectedRevision": revision,
                    }),
                    content_type="application/json",
                )
                peticion.user = usuario
                respuesta = progreso_consulta(
                    peticion, consulta_id=self.consulta_id,
                )
                return dolor, respuesta.status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as ejecutor:
            futuros = [ejecutor.submit(editar, 2), ejecutor.submit(editar, 7)]
            resultados = [f.result(timeout=60) for f in futuros]

        self.assertEqual(
            sorted(estado for _, estado in resultados),
            [200, 409],
            msg=f"Se esperaba una escritura aceptada y una rechazada: {resultados}",
        )
        ganador = next(dolor for dolor, estado in resultados if estado == 200)
        self.progreso.refresh_from_db()
        self.assertEqual(self.progreso.nivel_dolor, ganador)
        self.assertNotEqual(
            self.progreso.fecha_actualizacion.isoformat(), revision,
        )
