"""Prueba PostgreSQL: dos ediciones simultaneas de un tratamiento.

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

from .api_views import tratamiento_detalle_api
from .models import Tratamiento


class TratamientoConcurrenciaPostgreSQLTests(TransactionTestCase):
    """Usa dos hilos, cada uno con su conexion a PostgreSQL."""

    def setUp(self):
        if connection.vendor != "postgresql":
            self.skipTest("Prueba de concurrencia real reservada a PostgreSQL.")

        Usuario = get_user_model()
        usuario = Usuario.objects.create_user(
            username="fisio_race_tratamiento_kevin",
            password="Prueba12345!",
        )
        perfil = PerfilUsuario.objects.create(
            usuario=usuario,
            rol=PerfilUsuario.Rol.FISIOTERAPEUTA,
        )
        fisio = Fisioterapeuta.objects.create(usuario=perfil)

        usuario_paciente = Usuario.objects.create_user(
            username="paciente_race_tratamiento_kevin",
            password="Prueba12345!",
        )
        perfil_paciente = PerfilUsuario.objects.create(
            usuario=usuario_paciente,
            rol=PerfilUsuario.Rol.PACIENTE,
        )
        paciente = Paciente.objects.create(usuario=perfil_paciente)

        servicio = Servicio.objects.create(
            nombre="Servicio concurrencia tratamiento Kevin",
            precio_base=Decimal("400.00"),
        )
        motivo = MotivoConsulta.objects.create(
            nombre="Motivo concurrencia tratamiento Kevin",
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
        self.tratamiento = Tratamiento.objects.create(
            consulta=consulta,
            nombre="Tratamiento original",
            descripcion="Ejercicios iniciales",
            objetivo="Mejorar movilidad",
            fecha_inicio=date(2026, 11, 13),
            fecha_fin=date(2026, 11, 20),
            activo=True,
        )
        self.usuario_id = usuario.pk

    def test_dos_ediciones_simultaneas_no_pierden_datos(self):
        tratamiento_id = self.tratamiento.pk
        revision = self.tratamiento.fecha_actualizacion.isoformat()
        barrera = Barrier(2, timeout=20)

        def editar(nombre):
            close_old_connections()
            try:
                # ORM y conexion independientes en cada hilo.
                usuario = get_user_model().objects.get(pk=self.usuario_id)
                usuario.perfil  # Cargar el perfil antes de la barrera.
                barrera.wait()
                peticion = RequestFactory().patch(
                    f"/api/v1/tratamientos/{tratamiento_id}/",
                    data=json.dumps({
                        "nombre": nombre,
                        "expectedRevision": revision,
                    }),
                    content_type="application/json",
                )
                peticion.user = usuario
                respuesta = tratamiento_detalle_api(
                    peticion, tratamiento_id=tratamiento_id,
                )
                return nombre, respuesta.status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as ejecutor:
            futuros = [
                ejecutor.submit(editar, "Edicion concurrente A"),
                ejecutor.submit(editar, "Edicion concurrente B"),
            ]
            resultados = [f.result(timeout=60) for f in futuros]

        self.assertEqual(
            sorted(estado for _, estado in resultados),
            [200, 409],
            msg=f"Se esperaba una escritura aceptada y una rechazada: {resultados}",
        )
        ganador = next(nombre for nombre, estado in resultados if estado == 200)
        self.tratamiento.refresh_from_db()
        self.assertEqual(self.tratamiento.nombre, ganador)
        self.assertNotEqual(
            self.tratamiento.fecha_actualizacion.isoformat(), revision,
        )
