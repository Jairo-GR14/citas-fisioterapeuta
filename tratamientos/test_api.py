
from django.contrib.auth.models import AnonymousUser
from django.test import RequestFactory, SimpleTestCase
from django.urls import resolve

from .api_views import (
    tratamiento_detalle_api,
    tratamientos_consulta,
)


class TratamientosAPIBasicoTests(SimpleTestCase):

    def setUp(self):
        self.factory = RequestFactory()

    def test_ruta_lista_tratamientos(self):
        ruta = resolve(
            "/consultas/10/tratamientos/",
            urlconf="tratamientos.api_urls",
        )

        self.assertEqual(
            ruta.func,
            tratamientos_consulta,
        )
        self.assertEqual(ruta.kwargs["consulta_id"], 10)

    def test_ruta_detalle_tratamiento(self):
        ruta = resolve(
            "/tratamientos/5/",
            urlconf="tratamientos.api_urls",
        )

        self.assertEqual(
            ruta.func,
            tratamiento_detalle_api,
        )
        self.assertEqual(ruta.kwargs["tratamiento_id"], 5)

    def test_lista_requiere_autenticacion(self):
        request = self.factory.get(
            "/consultas/10/tratamientos/"
        )
        request.user = AnonymousUser()

        respuesta = tratamientos_consulta(
            request,
            consulta_id=10,
        )

        self.assertEqual(respuesta.status_code, 401)

    def test_detalle_requiere_autenticacion(self):
        request = self.factory.get("/tratamientos/5/")
        request.user = AnonymousUser()

        respuesta = tratamiento_detalle_api(
            request,
            tratamiento_id=5,
        )

        self.assertEqual(respuesta.status_code, 401)

    def test_rechaza_metodos_no_permitidos(self):
        request = self.factory.delete(
            "/consultas/10/tratamientos/"
        )

        respuesta = tratamientos_consulta(
            request,
            consulta_id=10,
        )

        self.assertEqual(respuesta.status_code, 405)


import json
from datetime import date, time
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase, RequestFactory
from django.utils import timezone

from citas.models import Cita, MotivoConsulta
from consultas.models import Consulta
from fisioterapeutas.models import Fisioterapeuta
from pacientes.models import Paciente
from precios.models import Servicio
from usuarios.models import PerfilUsuario

from .models import Tratamiento


class TratamientosAPIFuncionalesTests(TestCase):

    @classmethod
    def setUpTestData(cls):
        Usuario = get_user_model()

        cls.usuario = Usuario.objects.create_user(
            username="fisio_api_kevin",
            password="Prueba12345!",
        )

        cls.perfil = PerfilUsuario.objects.create(
            usuario=cls.usuario,
            rol=PerfilUsuario.Rol.FISIOTERAPEUTA,
        )

        cls.fisioterapeuta = Fisioterapeuta.objects.create(
            usuario=cls.perfil,
        )

        paciente_usuario = Usuario.objects.create_user(
            username="paciente_api_kevin",
            password="Prueba12345!",
        )

        paciente_perfil = PerfilUsuario.objects.create(
            usuario=paciente_usuario,
            rol=PerfilUsuario.Rol.PACIENTE,
        )

        cls.paciente = Paciente.objects.create(
            usuario=paciente_perfil,
        )

        servicio = Servicio.objects.create(
            nombre="Servicio de prueba API",
            precio_base=Decimal("400.00"),
        )

        motivo = MotivoConsulta.objects.create(
            nombre="Motivo de prueba API",
        )

        cls.cita = Cita.objects.create(
            paciente=cls.paciente,
            fisioterapeuta=cls.fisioterapeuta,
            servicio=servicio,
            motivo=motivo,
            fecha=date(2026, 11, 13),
            hora=time(10, 0),
            estado=Cita.Estado.EN_PROCESO,
            costo_estimado=Decimal("400.00"),
        )

        cls.consulta = Consulta.objects.create(
            cita=cls.cita,
            fecha_inicio=timezone.now(),
        )

        cls.tratamiento = Tratamiento.objects.create(
            consulta=cls.consulta,
            nombre="Rehabilitación inicial",
            descripcion="Ejercicios iniciales",
            objetivo="Mejorar movilidad",
            fecha_inicio=date(2026, 11, 13),
            fecha_fin=date(2026, 11, 20),
            activo=True,
        )

    def setUp(self):
        self.factory = RequestFactory()

    def datos_validos(self):
        return {
            "nombre": "Terapia de fortalecimiento",
            "descripcion": "Ejercicios progresivos",
            "objetivo": "Recuperar fuerza",
            "fecha_inicio": "2026-11-13",
            "fecha_fin": "2026-11-20",
            "activo": True,
        }

    def test_crear_tratamiento_api(self):
        from .api_views import tratamientos_consulta

        request = self.factory.post(
            "/consultas/1/tratamientos/",
            data=json.dumps(self.datos_validos()),
            content_type="application/json",
        )
        request.user = self.usuario

        respuesta = tratamientos_consulta(
            request,
            consulta_id=self.consulta.pk,
        )

        self.assertEqual(respuesta.status_code, 201)

        self.assertTrue(
            Tratamiento.objects.filter(
                consulta=self.consulta,
                nombre="Terapia de fortalecimiento",
            ).exists()
        )

    def test_editar_tratamiento_api(self):
        from .api_views import tratamiento_detalle_api

        request = self.factory.patch(
            "/tratamientos/1/",
            data=json.dumps({
                "nombre": "Tratamiento actualizado",
                "expectedRevision": self.tratamiento.fecha_actualizacion.isoformat(),
            }),
            content_type="application/json",
        )
        request.user = self.usuario

        respuesta = tratamiento_detalle_api(
            request,
            tratamiento_id=self.tratamiento.pk,
        )

        self.assertEqual(respuesta.status_code, 200)

        self.tratamiento.refresh_from_db()

        self.assertEqual(
            self.tratamiento.nombre,
            "Tratamiento actualizado",
        )

    def test_rechazar_fechas_incorrectas(self):
        from .api_views import tratamientos_consulta

        datos = self.datos_validos()
        datos["fecha_fin"] = "2026-11-01"

        request = self.factory.post(
            "/consultas/1/tratamientos/",
            data=json.dumps(datos),
            content_type="application/json",
        )
        request.user = self.usuario

        respuesta = tratamientos_consulta(
            request,
            consulta_id=self.consulta.pk,
        )

        self.assertEqual(respuesta.status_code, 400)

    def test_no_crear_en_cita_finalizada(self):
        from .api_views import tratamientos_consulta

        self.cita.estado = Cita.Estado.FINALIZADA
        self.cita.save(update_fields=["estado"])

        request = self.factory.post(
            "/consultas/1/tratamientos/",
            data=json.dumps(self.datos_validos()),
            content_type="application/json",
        )
        request.user = self.usuario

        respuesta = tratamientos_consulta(
            request,
            consulta_id=self.consulta.pk,
        )

        self.assertEqual(respuesta.status_code, 409)


    def test_paciente_puede_consultar_su_tratamiento(self):
        from .api_views import tratamiento_detalle_api

        request = self.factory.get(
            f"/tratamientos/{self.tratamiento.pk}/"
        )
        request.user = self.paciente.usuario.usuario

        respuesta = tratamiento_detalle_api(
            request,
            tratamiento_id=self.tratamiento.pk,
        )

        self.assertEqual(respuesta.status_code, 200)

        datos = json.loads(respuesta.content)

        self.assertEqual(
            datos["item"]["nombre"],
            "Rehabilitación inicial",
        )

    def test_paciente_no_puede_editar_tratamiento(self):
        from .api_views import tratamiento_detalle_api

        request = self.factory.patch(
            f"/tratamientos/{self.tratamiento.pk}/",
            data=json.dumps({
                "nombre": "Cambio no autorizado",
            }),
            content_type="application/json",
        )
        request.user = self.paciente.usuario.usuario

        respuesta = tratamiento_detalle_api(
            request,
            tratamiento_id=self.tratamiento.pk,
        )

        self.assertEqual(respuesta.status_code, 403)

        self.tratamiento.refresh_from_db()
        self.assertEqual(
            self.tratamiento.nombre,
            "Rehabilitación inicial",
        )

    def test_otro_fisioterapeuta_no_puede_ver_tratamiento(self):
        from .api_views import tratamiento_detalle_api

        Usuario = get_user_model()

        otro_usuario = Usuario.objects.create_user(
            username="otro_fisio_kevin",
            password="Prueba12345!",
        )

        otro_perfil = PerfilUsuario.objects.create(
            usuario=otro_usuario,
            rol=PerfilUsuario.Rol.FISIOTERAPEUTA,
        )

        Fisioterapeuta.objects.create(
            usuario=otro_perfil,
        )

        request = self.factory.get(
            f"/tratamientos/{self.tratamiento.pk}/"
        )
        request.user = otro_usuario

        respuesta = tratamiento_detalle_api(
            request,
            tratamiento_id=self.tratamiento.pk,
        )

        self.assertEqual(respuesta.status_code, 403)

    def test_otro_paciente_no_puede_ver_tratamiento(self):
        from .api_views import tratamiento_detalle_api

        Usuario = get_user_model()

        otro_usuario = Usuario.objects.create_user(
            username="otro_paciente_kevin",
            password="Prueba12345!",
        )

        otro_perfil = PerfilUsuario.objects.create(
            usuario=otro_usuario,
            rol=PerfilUsuario.Rol.PACIENTE,
        )

        Paciente.objects.create(
            usuario=otro_perfil,
        )

        request = self.factory.get(
            f"/tratamientos/{self.tratamiento.pk}/"
        )
        request.user = otro_usuario

        respuesta = tratamiento_detalle_api(
            request,
            tratamiento_id=self.tratamiento.pk,
        )

        self.assertEqual(respuesta.status_code, 403)

    def test_fisioterapeuta_inactivo_no_puede_editar(self):
        from .api_views import tratamiento_detalle_api

        self.fisioterapeuta.activo = False
        self.fisioterapeuta.save(update_fields=["activo"])

        request = self.factory.patch(
            f"/tratamientos/{self.tratamiento.pk}/",
            data=json.dumps({
                "nombre": "Cambio no permitido",
            }),
            content_type="application/json",
        )
        request.user = self.usuario

        respuesta = tratamiento_detalle_api(
            request,
            tratamiento_id=self.tratamiento.pk,
        )

        self.assertEqual(respuesta.status_code, 403)

        self.tratamiento.refresh_from_db()
        self.assertEqual(
            self.tratamiento.nombre,
            "Rehabilitación inicial",
        )


    def test_http_sesion_y_proteccion_csrf(self):
        from django.middleware.csrf import get_token
        from django.test import Client, override_settings

        cliente = Client(enforce_csrf_checks=True)
        cliente.force_login(self.usuario)

        ruta = f"/consultas/{self.consulta.pk}/tratamientos/"
        datos = json.dumps(self.datos_validos())

        with override_settings(ROOT_URLCONF="tratamientos.api_urls"):
            respuesta_sin_token = cliente.post(
                ruta,
                data=datos,
                content_type="application/json",
            )

            self.assertEqual(
                respuesta_sin_token.status_code,
                403,
            )

            self.assertFalse(
                Tratamiento.objects.filter(
                    consulta=self.consulta,
                    nombre="Terapia de fortalecimiento",
                ).exists()
            )

            solicitud = self.factory.get(ruta)
            token = get_token(solicitud)
            cliente.cookies["csrftoken"] = token

            respuesta_con_token = cliente.post(
                ruta,
                data=datos,
                content_type="application/json",
                HTTP_X_CSRFTOKEN=token,
            )

            self.assertEqual(
                respuesta_con_token.status_code,
                201,
                respuesta_con_token.content.decode(),
            )

            self.assertTrue(
                Tratamiento.objects.filter(
                    consulta=self.consulta,
                    nombre="Terapia de fortalecimiento",
                ).exists()
            )

    def test_integracion_http_ruta_publica(self):
        from django.urls import reverse

        ruta = reverse(
            "tratamientos_api:tratamientos_consulta",
            kwargs={"consulta_id": self.consulta.pk},
        )

        self.assertEqual(
            ruta,
            f"/api/v1/consultas/{self.consulta.pk}/tratamientos/",
        )

        respuesta_anonima = self.client.get(ruta)

        self.assertEqual(
            respuesta_anonima.status_code,
            401,
        )

        self.client.force_login(self.usuario)

        respuesta = self.client.get(ruta)

        self.assertEqual(
            respuesta.status_code,
            200,
            respuesta.content.decode(),
        )

        datos = respuesta.json()

        self.assertEqual(len(datos["items"]), 1)

        self.assertEqual(
            datos["items"][0]["id"],
            str(self.tratamiento.pk),
        )


    def test_rechazar_edicion_con_revision_obsoleta(self):
        from datetime import timedelta
        from .api_views import tratamiento_detalle_api

        revision_anterior = (
            self.tratamiento.fecha_actualizacion.isoformat()
        )

        Tratamiento.objects.filter(
            pk=self.tratamiento.pk
        ).update(
            nombre="Cambio de otro editor",
            fecha_actualizacion=(
                self.tratamiento.fecha_actualizacion
                + timedelta(seconds=5)
            ),
        )

        request = self.factory.patch(
            f"/api/v1/tratamientos/{self.tratamiento.pk}/",
            data=json.dumps({
                "nombre": "Cambio obsoleto",
                "expectedRevision": revision_anterior,
            }),
            content_type="application/json",
        )

        request.user = self.usuario

        respuesta = tratamiento_detalle_api(
            request,
            tratamiento_id=self.tratamiento.pk,
        )

        self.assertEqual(respuesta.status_code, 409)

        self.tratamiento.refresh_from_db()

        self.assertEqual(
            self.tratamiento.nombre,
            "Cambio de otro editor",
        )


    def test_superusuario_no_puede_ver_tratamiento_html(self):
        from django.contrib.auth import get_user_model
        from django.urls import reverse

        Usuario = get_user_model()

        administrador = Usuario.objects.create_superuser(
            username="admin_html_tratamientos_kevin",
            email="admin@example.com",
            password="Prueba12345!",
        )

        self.client.force_login(administrador)

        respuesta = self.client.get(
            reverse(
                "tratamientos:detalle_tratamiento",
                kwargs={
                    "tratamiento_id": self.tratamiento.pk,
                },
            )
        )

        self.assertEqual(respuesta.status_code, 403)
