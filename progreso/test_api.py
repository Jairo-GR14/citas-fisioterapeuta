
from django.contrib.auth.models import AnonymousUser
from django.test import RequestFactory, SimpleTestCase
from django.urls import resolve

from .api_views import progreso_consulta


class ProgresoAPIBasicoTests(SimpleTestCase):

    def setUp(self):
        self.factory = RequestFactory()

    def test_ruta_progreso_consulta(self):
        ruta = resolve(
            "/consultas/10/progreso/",
            urlconf="progreso.api_urls",
        )

        self.assertEqual(
            ruta.func,
            progreso_consulta,
        )
        self.assertEqual(
            ruta.kwargs["consulta_id"],
            10,
        )

    def test_consultar_requiere_autenticacion(self):
        request = self.factory.get(
            "/consultas/10/progreso/"
        )
        request.user = AnonymousUser()

        respuesta = progreso_consulta(
            request,
            consulta_id=10,
        )

        self.assertEqual(respuesta.status_code, 401)

    def test_registrar_requiere_autenticacion(self):
        request = self.factory.post(
            "/consultas/10/progreso/",
            data="{}",
            content_type="application/json",
        )
        request.user = AnonymousUser()

        respuesta = progreso_consulta(
            request,
            consulta_id=10,
        )

        self.assertEqual(respuesta.status_code, 401)

    def test_editar_requiere_autenticacion(self):
        request = self.factory.patch(
            "/consultas/10/progreso/",
            data="{}",
            content_type="application/json",
        )
        request.user = AnonymousUser()

        respuesta = progreso_consulta(
            request,
            consulta_id=10,
        )

        self.assertEqual(respuesta.status_code, 401)

    def test_rechaza_metodos_no_permitidos(self):
        request = self.factory.delete(
            "/consultas/10/progreso/"
        )

        respuesta = progreso_consulta(
            request,
            consulta_id=10,
        )

        self.assertEqual(respuesta.status_code, 405)


import json
from datetime import time
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone

from citas.models import Cita, MotivoConsulta
from consultas.models import Consulta
from fisioterapeutas.models import Fisioterapeuta
from pacientes.models import Paciente
from precios.models import Servicio
from usuarios.models import PerfilUsuario

from .models import Progreso


class ProgresoAPIFuncionalesTests(TestCase):

    @classmethod
    def setUpTestData(cls):
        Usuario = get_user_model()

        cls.usuario = Usuario.objects.create_user(
            username="fisio_progreso_api_kevin",
            password="Prueba12345!",
        )

        perfil = PerfilUsuario.objects.create(
            usuario=cls.usuario,
            rol=PerfilUsuario.Rol.FISIOTERAPEUTA,
        )

        fisioterapeuta = Fisioterapeuta.objects.create(
            usuario=perfil,
        )

        usuario_paciente = Usuario.objects.create_user(
            username="paciente_progreso_api_kevin",
            password="Prueba12345!",
        )

        perfil_paciente = PerfilUsuario.objects.create(
            usuario=usuario_paciente,
            rol=PerfilUsuario.Rol.PACIENTE,
        )

        paciente = Paciente.objects.create(
            usuario=perfil_paciente,
        )

        servicio = Servicio.objects.create(
            nombre="Servicio prueba progreso API",
            precio_base=Decimal("400.00"),
        )

        motivo = MotivoConsulta.objects.create(
            nombre="Seguimiento de progreso API",
        )

        cls.cita = Cita.objects.create(
            paciente=paciente,
            fisioterapeuta=fisioterapeuta,
            servicio=servicio,
            motivo=motivo,
            fecha=timezone.localdate(),
            hora=time(10, 0),
            estado=Cita.Estado.EN_PROCESO,
            costo_estimado=Decimal("400.00"),
        )

        cls.consulta = Consulta.objects.create(
            cita=cls.cita,
            fecha_inicio=timezone.now(),
        )

    def setUp(self):
        self.factory = RequestFactory()

    def crear_peticion(self, metodo, datos=None):
        ruta = f"/consultas/{self.consulta.pk}/progreso/"

        if metodo == "GET":
            request = self.factory.get(ruta)
        elif metodo == "POST":
            request = self.factory.post(
                ruta,
                data=json.dumps(datos),
                content_type="application/json",
            )
        else:
            request = self.factory.patch(
                ruta,
                data=json.dumps(datos),
                content_type="application/json",
            )

        request.user = self.usuario
        return request

    def datos_validos(self):
        return {
            "movilidad": "Movilidad limitada",
            "nivel_dolor": 5,
            "ejercicios_realizados": "Ejercicios suaves",
            "avances": "Mejora gradual",
            "observaciones": "Sin complicaciones",
            "recomendaciones": "Continuar ejercicios",
        }

    def test_registrar_progreso(self):
        request = self.crear_peticion(
            "POST", self.datos_validos()
        )

        respuesta = progreso_consulta(
            request, self.consulta.pk
        )

        self.assertEqual(respuesta.status_code, 201)
        self.assertTrue(
            Progreso.objects.filter(
                consulta=self.consulta,
                nivel_dolor=5,
            ).exists()
        )

    def test_consultar_progreso(self):
        Progreso.objects.create(
            consulta=self.consulta,
            nivel_dolor=5,
            movilidad="Movilidad limitada",
        )

        request = self.crear_peticion("GET")

        respuesta = progreso_consulta(
            request, self.consulta.pk
        )

        self.assertEqual(respuesta.status_code, 200)

        datos = json.loads(respuesta.content)
        self.assertEqual(datos["item"]["nivel_dolor"], 5)


    def test_actualizar_progreso(self):
        progreso = Progreso.objects.create(
            consulta=self.consulta,
            nivel_dolor=6,
        )

        request = self.crear_peticion(
            "PATCH",
            {
                "nivel_dolor": 3,
                "avances": "Mejora notable",
                "expectedRevision": progreso.fecha_actualizacion.isoformat(),
            },
        )

        respuesta = progreso_consulta(
            request, self.consulta.pk
        )

        self.assertEqual(respuesta.status_code, 200)

        progreso.refresh_from_db()
        self.assertEqual(progreso.nivel_dolor, 3)
        self.assertEqual(progreso.avances, "Mejora notable")

    def test_rechazar_progreso_duplicado(self):
        Progreso.objects.create(
            consulta=self.consulta,
            nivel_dolor=5,
        )

        request = self.crear_peticion(
            "POST", self.datos_validos()
        )

        respuesta = progreso_consulta(
            request, self.consulta.pk
        )

        self.assertEqual(respuesta.status_code, 409)
        self.assertEqual(
            Progreso.objects.filter(
                consulta=self.consulta
            ).count(),
            1,
        )

    def test_rechazar_dolor_fuera_de_rango(self):
        datos = self.datos_validos()
        datos["nivel_dolor"] = 11

        request = self.crear_peticion("POST", datos)

        respuesta = progreso_consulta(
            request, self.consulta.pk
        )

        self.assertEqual(respuesta.status_code, 400)

    def test_no_registrar_en_cita_finalizada(self):
        self.cita.estado = Cita.Estado.FINALIZADA
        self.cita.save(update_fields=["estado"])

        request = self.crear_peticion(
            "POST", self.datos_validos()
        )

        respuesta = progreso_consulta(
            request, self.consulta.pk
        )

        self.assertEqual(respuesta.status_code, 409)


    def test_paciente_puede_consultar_su_progreso(self):
        Progreso.objects.create(
            consulta=self.consulta,
            nivel_dolor=4,
            avances="Mejora en movilidad",
        )

        request = self.factory.get(
            f"/consultas/{self.consulta.pk}/progreso/"
        )
        request.user = self.cita.paciente.usuario.usuario

        respuesta = progreso_consulta(
            request, self.consulta.pk
        )

        self.assertEqual(respuesta.status_code, 200)

        datos = json.loads(respuesta.content)
        self.assertEqual(datos["item"]["nivel_dolor"], 4)

    def test_paciente_no_puede_modificar_progreso(self):
        progreso = Progreso.objects.create(
            consulta=self.consulta,
            nivel_dolor=5,
        )

        request = self.factory.patch(
            f"/consultas/{self.consulta.pk}/progreso/",
            data=json.dumps({"nivel_dolor": 1}),
            content_type="application/json",
        )
        request.user = self.cita.paciente.usuario.usuario

        respuesta = progreso_consulta(
            request, self.consulta.pk
        )

        self.assertEqual(respuesta.status_code, 403)

        progreso.refresh_from_db()
        self.assertEqual(progreso.nivel_dolor, 5)

    def test_otro_paciente_no_puede_consultar_progreso(self):
        Progreso.objects.create(
            consulta=self.consulta,
            nivel_dolor=6,
        )

        Usuario = get_user_model()

        otro_usuario = Usuario.objects.create_user(
            username="otro_paciente_progreso_kevin",
            password="Prueba12345!",
        )

        otro_perfil = PerfilUsuario.objects.create(
            usuario=otro_usuario,
            rol=PerfilUsuario.Rol.PACIENTE,
        )

        Paciente.objects.create(usuario=otro_perfil)

        request = self.factory.get(
            f"/consultas/{self.consulta.pk}/progreso/"
        )
        request.user = otro_usuario

        respuesta = progreso_consulta(
            request, self.consulta.pk
        )

        self.assertEqual(respuesta.status_code, 403)

    def test_otro_fisioterapeuta_no_puede_consultar(self):
        Progreso.objects.create(
            consulta=self.consulta,
            nivel_dolor=5,
        )

        Usuario = get_user_model()

        otro_usuario = Usuario.objects.create_user(
            username="otro_fisio_progreso_kevin",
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
            f"/consultas/{self.consulta.pk}/progreso/"
        )
        request.user = otro_usuario

        respuesta = progreso_consulta(
            request, self.consulta.pk
        )

        self.assertEqual(respuesta.status_code, 403)

    def test_fisioterapeuta_inactivo_no_puede_modificar(self):
        progreso = Progreso.objects.create(
            consulta=self.consulta,
            nivel_dolor=5,
        )

        fisioterapeuta = self.cita.fisioterapeuta
        fisioterapeuta.activo = False
        fisioterapeuta.save(update_fields=["activo"])

        request = self.factory.patch(
            f"/consultas/{self.consulta.pk}/progreso/",
            data=json.dumps({"nivel_dolor": 2}),
            content_type="application/json",
        )
        request.user = self.usuario

        respuesta = progreso_consulta(
            request, self.consulta.pk
        )

        self.assertEqual(respuesta.status_code, 403)

        progreso.refresh_from_db()
        self.assertEqual(progreso.nivel_dolor, 5)


    def test_http_sesion_y_proteccion_csrf(self):
        from django.middleware.csrf import get_token
        from django.test import Client, override_settings

        cliente = Client(enforce_csrf_checks=True)
        cliente.force_login(self.usuario)

        ruta = f"/consultas/{self.consulta.pk}/progreso/"
        datos = json.dumps(self.datos_validos())

        with override_settings(ROOT_URLCONF="progreso.api_urls"):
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
                Progreso.objects.filter(
                    consulta=self.consulta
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
                Progreso.objects.filter(
                    consulta=self.consulta,
                    nivel_dolor=5,
                ).exists()
            )


    def test_integracion_http_ruta_publica(self):
        from django.urls import reverse

        ruta = reverse(
            "progreso_api:progreso_consulta",
            kwargs={"consulta_id": self.consulta.pk},
        )

        self.assertEqual(
            ruta,
            f"/api/v1/consultas/{self.consulta.pk}/progreso/",
        )

        progreso = Progreso.objects.create(
            consulta=self.consulta,
            nivel_dolor=4,
            avances="Mejora en movilidad",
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

        self.assertEqual(
            datos["item"]["id"],
            str(progreso.pk),
        )

        self.assertEqual(
            datos["item"]["nivel_dolor"],
            4,
        )


    def test_rechazar_edicion_con_revision_obsoleta(self):
        progreso = Progreso.objects.create(
            consulta=self.consulta,
            nivel_dolor=6,
        )

        revision_anterior = progreso.fecha_actualizacion.isoformat()

        primera_peticion = self.crear_peticion(
            "PATCH",
            {
                "nivel_dolor": 4,
                "expectedRevision": revision_anterior,
            },
        )

        primera_respuesta = progreso_consulta(
            primera_peticion,
            self.consulta.pk,
        )

        self.assertEqual(primera_respuesta.status_code, 200)

        segunda_peticion = self.crear_peticion(
            "PATCH",
            {
                "nivel_dolor": 2,
                "expectedRevision": revision_anterior,
            },
        )

        segunda_respuesta = progreso_consulta(
            segunda_peticion,
            self.consulta.pk,
        )

        self.assertEqual(segunda_respuesta.status_code, 409)

        progreso.refresh_from_db()

        self.assertEqual(progreso.nivel_dolor, 4)



    def test_paciente_no_recibe_observaciones_privadas(self):
        Progreso.objects.create(
            consulta=self.consulta,
            nivel_dolor=4,
            avances="Mejora en movilidad",
            observaciones="Nota privada del fisioterapeuta",
        )

        request = self.factory.get(
            f"/consultas/{self.consulta.pk}/progreso/"
        )
        request.user = self.cita.paciente.usuario.usuario

        respuesta = progreso_consulta(
            request,
            self.consulta.pk,
        )

        self.assertEqual(respuesta.status_code, 200)

        datos = json.loads(respuesta.content)

        self.assertEqual(
            datos["item"]["avances"],
            "Mejora en movilidad",
        )

        self.assertNotIn(
            "observaciones",
            datos["item"],
        )



    def test_fisioterapeuta_puede_ver_observaciones(self):
        Progreso.objects.create(
            consulta=self.consulta,
            nivel_dolor=4,
            avances="Mejora en movilidad",
            observaciones="Nota privada del fisioterapeuta",
        )

        request = self.factory.get(
            f"/api/v1/consultas/{self.consulta.pk}/progreso/"
        )
        request.user = self.usuario

        respuesta = progreso_consulta(
            request,
            self.consulta.pk,
        )

        self.assertEqual(respuesta.status_code, 200)

        datos = json.loads(respuesta.content)

        self.assertEqual(
            datos["item"]["observaciones"],
            "Nota privada del fisioterapeuta",
        )



    def test_historial_paciente_muestra_sus_registros(self):
        from django.urls import reverse
        from tratamientos.models import Tratamiento

        progreso = Progreso.objects.create(
            consulta=self.consulta,
            nivel_dolor=4,
            avances="Mejora en movilidad",
            observaciones="Nota privada del fisioterapeuta",
        )

        tratamiento = Tratamiento.objects.create(
            consulta=self.consulta,
            nombre="Terapia de movilidad",
            descripcion="Ejercicios de movilidad",
            objetivo="Mejorar la recuperación",
        )

        ruta = reverse("progreso_api:historial_paciente")

        respuesta_anonima = self.client.get(ruta)
        self.assertEqual(respuesta_anonima.status_code, 401)

        self.client.force_login(
            self.cita.paciente.usuario.usuario
        )

        respuesta = self.client.get(ruta)

        self.assertEqual(
            respuesta.status_code,
            200,
            respuesta.content.decode(),
        )

        datos = respuesta.json()

        self.assertEqual(len(datos["items"]), 1)
        self.assertEqual(len(datos["treatments"]), 1)

        self.assertEqual(
            datos["items"][0]["id"],
            str(progreso.pk),
        )

        self.assertEqual(
            datos["treatments"][0]["id"],
            str(tratamiento.pk),
        )

        self.assertNotIn(
            "observaciones",
            datos["items"][0],
        )


    def test_historial_rechaza_perfil_paciente_inactivo(self):
        from django.urls import reverse

        perfil = self.cita.paciente.usuario
        perfil.activo = False
        perfil.save(update_fields=["activo"])

        self.client.force_login(perfil.usuario)

        respuesta = self.client.get(
            reverse("progreso_api:historial_paciente")
        )

        self.assertEqual(respuesta.status_code, 403)



    def test_historial_rechaza_fisioterapeuta(self):
        from django.urls import reverse

        self.client.force_login(self.usuario)

        respuesta = self.client.get(
            reverse("progreso_api:historial_paciente")
        )

        self.assertEqual(respuesta.status_code, 403)



    def test_historial_no_muestra_datos_de_otro_paciente(self):
        from django.contrib.auth import get_user_model
        from django.urls import reverse
        from tratamientos.models import Tratamiento

        progreso = Progreso.objects.create(
            consulta=self.consulta,
            nivel_dolor=5,
            avances="Recuperación del paciente original",
            observaciones="Información clínica privada",
        )

        tratamiento = Tratamiento.objects.create(
            consulta=self.consulta,
            nombre="Terapia de rehabilitación",
            descripcion="Ejercicios terapéuticos",
            objetivo="Mejorar movilidad",
        )

        Usuario = get_user_model()

        otro_usuario = Usuario.objects.create_user(
            username="paciente_historial_ajeno_kevin",
            password="Prueba12345!",
        )

        otro_perfil = PerfilUsuario.objects.create(
            usuario=otro_usuario,
            rol=PerfilUsuario.Rol.PACIENTE,
        )

        Paciente.objects.create(usuario=otro_perfil)

        ruta = reverse("progreso_api:historial_paciente")

        self.client.force_login(otro_usuario)

        respuesta_ajena = self.client.get(ruta)

        self.assertEqual(respuesta_ajena.status_code, 200)
        self.assertEqual(respuesta_ajena.json()["items"], [])
        self.assertEqual(respuesta_ajena.json()["treatments"], [])

        self.client.force_login(
            self.cita.paciente.usuario.usuario
        )

        respuesta_propia = self.client.get(ruta)

        self.assertEqual(respuesta_propia.status_code, 200)

        datos = respuesta_propia.json()

        self.assertEqual(
            datos["items"][0]["id"],
            str(progreso.pk),
        )

        self.assertEqual(
            datos["treatments"][0]["id"],
            str(tratamiento.pk),
        )

        self.assertNotIn(
            "observaciones",
            datos["items"][0],
        )



    def test_vista_html_paciente_oculta_observaciones(self):
        from django.urls import reverse

        Progreso.objects.create(
            consulta=self.consulta,
            nivel_dolor=4,
            avances="Mejora en movilidad",
            observaciones="NOTA CLINICA PRIVADA KEVIN",
        )

        self.client.force_login(
            self.cita.paciente.usuario.usuario
        )

        respuesta = self.client.get(
            reverse(
                "progreso:progreso_paciente",
                kwargs={"consulta_id": self.consulta.pk},
            )
        )

        self.assertEqual(respuesta.status_code, 200)

        self.assertContains(
            respuesta,
            "Mejora en movilidad",
        )

        self.assertNotContains(
            respuesta,
            "NOTA CLINICA PRIVADA KEVIN",
        )
