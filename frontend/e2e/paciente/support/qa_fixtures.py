"""Authorized local fixture preparation, invoked only by the isolated QA launcher."""

from contextlib import nullcontext
from datetime import date, datetime, time, timedelta
from decimal import Decimal
import json
from pathlib import Path
import secrets
import sys
from unittest.mock import patch

import django
from django.db import connection, transaction

if "QA_DATABASE" not in globals() or connection.vendor != "sqlite":
    raise SystemExit("Use qa_manage.py; refusing an unverified database.")
if Path(connection.settings_dict["NAME"]) != QA_DATABASE:
    raise SystemExit("Refusing an unexpected database.")
django.setup()
with connection.cursor() as cursor:
    cursor.execute("PRAGMA database_list")
    databases = cursor.fetchall()
    if len(databases) != 1 or Path(databases[0][2]).resolve(strict=True) != QA_DATABASE:
        raise SystemExit("SQLite opened an unexpected database.")

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.middleware.csrf import get_token
from django.test import RequestFactory
from django.utils import timezone
from calificaciones import api_views as rating
from calificaciones.models import Calificacion
from citas import api_views as appointments
from citas.models import Cita, MotivoConsulta
from consultas import api_views as clinical
from consultas.models import Consulta
from fisioterapeutas import api_views as professionals
from fisioterapeutas.models import Fisioterapeuta, HorarioDisponible
from notificaciones import api_views as notifications
from notificaciones.models import Notificacion
from pacientes.models import Paciente
from precios.forms import ServicioForm
from precios.models import Servicio
from progreso import api_views as progress
from progreso.models import Progreso
from recetas import api_views as recipes
from recetas.models import Receta
from tratamientos import api_views as treatment
from tratamientos.models import Tratamiento
from usuarios.models import PerfilUsuario


class Problem(Exception):
    """Only fixed QA diagnostics, never bodies, secrets or exception payloads."""


def ensure(condition, message):
    if not condition:
        raise Problem(message)


User = get_user_model()
ACCOUNTS = {
    "A": ("qa.paciente", PerfilUsuario.Rol.PACIENTE),
    "B": ("qa.paciente.otro", PerfilUsuario.Rol.PACIENTE),
    "F": ("qa.fisio", PerfilUsuario.Rol.FISIOTERAPEUTA),
    "ADMIN": ("qa.admin", PerfilUsuario.Rol.ADMINISTRADOR),
}
PAST = date(2026, 12, 4)
FUTURE = date(2026, 12, 21)
SPECS = {
    "A-ELEGIBLE": ("A", PAST, 9, "FINALIZADA", False, "1"),
    "A-CALIFICADA": ("A", PAST, 10, "FINALIZADA", True, "2"),
    "B-ELEGIBLE": ("B", PAST, 11, "FINALIZADA", False, "2"),
    "A-CANCELABLE": ("A", FUTURE, 9, "PROGRAMADA", False, "1"),
    "B-CONTROL": ("B", FUTURE, 10, "CONFIRMADA", False, "2"),
    "A-CONFIRMADA": ("A", FUTURE, 11, "CONFIRMADA", False, "1"),
    "A-CANCELADA": ("A", FUTURE, 12, "CANCELADA", False, "2"),
    "B-PROGRAMADA": ("B", FUTURE, 13, "PROGRAMADA", False, "1"),
}
SERVICES = {
    "1": ("QA Paciente Sesion 45", "350.25", 45),
    "2": ("QA Paciente Sesion 60", "480.00", 60),
}
REASON = "QA Paciente Motivo Ficticio"
PREFIX = "QA-CITA-PACIENTE-"
REQUESTS = RequestFactory()


def localstamp(day, hour):
    return timezone.make_aware(datetime.combine(day, time(hour)))


def clock(stamp):
    return patch.object(timezone, "now", return_value=stamp) if stamp else nullcontext()


def invoke(view, method, actor, body, expected, *ids):
    # Application handlers are invoked in-process solely to prepare fixtures.
    # No HTTP server, fake permission checks, or persisted session cookies.
    request = REQUESTS.generic(method, "/", json.dumps(body), content_type="application/json")
    request.user = actor
    ensure(not settings.CSRF_USE_SESSIONS, "La preparacion local no crea sesiones.")
    request.META["HTTP_X_CSRFTOKEN"] = get_token(request)
    request.COOKIES[settings.CSRF_COOKIE_NAME] = request.META["CSRF_COOKIE"]
    response = view(request, *ids)
    if response.status_code != expected:
        known = {"CONFLICT", "VALIDATION_ERROR", "BAD_REQUEST", "NOT_FOUND",
                 "FORBIDDEN", "UNAUTHENTICATED", "METHOD_NOT_ALLOWED"}
        code = None
        if response.get("Content-Type", "").startswith("application/json"):
            code = json.loads(response.content).get("error", {}).get("code")
        raise Problem(f"{view.__name__}: estado interno {response.status_code}"
                      + (f" {code}" if code in known else ""))


def save_valid(instance):
    instance.full_clean()
    instance.save()
    return instance


def account(code):
    username, role = ACCOUNTS[code]
    with clock(localstamp(PAST - timedelta(days=4), 8)), transaction.atomic():
        actor = User.objects.filter(username=username).first()
        if actor is None:
            actor = User(username=username, email=f"{username}@example.invalid",
                         first_name="Paciente QA" if code in ("A", "B") else "Cuenta QA",
                         last_name=code, is_active=True, is_staff=False,
                         is_superuser=False, date_joined=timezone.now())
            initial = secrets.token_urlsafe(36)
            try:
                validate_password(initial, user=actor)
                actor.set_password(initial)
                save_valid(actor)
                ensure(actor.check_password(initial), "No se pudo comprobar el hash inicial.")
            finally:
                del initial
        ensure(actor.is_active and not actor.is_superuser and not actor.is_staff
               and actor.has_usable_password(), "Atributos de cuenta inesperados.")
        profile = PerfilUsuario.objects.filter(usuario=actor).first()
        if profile is None:
            profile = save_valid(PerfilUsuario(usuario=actor, rol=role))
        ensure(profile.activo and profile.rol == role, "Perfil o rol inesperado.")
        if code in ("A", "B") and not Paciente.objects.filter(usuario=profile).exists():
            save_valid(Paciente(usuario=profile, fecha_nacimiento=date(1991 if code == "A" else 1995, 2, 12),
                                direccion=f"Domicilio ficticio QA {code}",
                                contacto_emergencia=f"Contacto ficticio QA {code}",
                                antecedentes_medicos=f"Antecedente simulado QA {code}"))
        if code == "F" and not Fisioterapeuta.objects.filter(usuario=profile).exists():
            save_valid(Fisioterapeuta(usuario=profile, especialidad="Fisioterapia ficticia QA",
                                      cedula_profesional="QA-SIN-CEDULA-REAL"))


def actor(code):
    return User.objects.select_related("perfil").get(username=ACCOUNTS[code][0])


def catalog(key):
    name, price, length = SERVICES[key]
    with clock(localstamp(PAST - timedelta(days=4), 9)), transaction.atomic():
        row = Servicio.objects.filter(nombre=name).first()
        if row is None:
            form = ServicioForm(data={"nombre": name, "descripcion": "Servicio ficticio para QA",
                                      "precio_base": price, "duracion_minutos": length, "activo": True})
            ensure(form.is_valid(), "Servicio rechazado por ServicioForm.")
            row = form.save()
        ensure(row.activo and row.precio_base == Decimal(price) and row.duracion_minutos == length,
               "Servicio QA distinto del catalogo previsto.")


def add_reason():
    with clock(localstamp(PAST - timedelta(days=4), 9)), transaction.atomic():
        if not MotivoConsulta.objects.filter(nombre=REASON).exists():
            save_valid(MotivoConsulta(nombre=REASON))


def schedule(weekday):
    fisio = actor("F").perfil.fisioterapeuta
    if HorarioDisponible.objects.filter(fisioterapeuta=fisio, dia_semana=weekday,
                                       hora_inicio=time(9), hora_fin=time(16), activo=True).exists():
        return
    with clock(localstamp(PAST - timedelta(days=4), 9)):
        invoke(professionals.horarios_create, "POST", actor("ADMIN"),
               {"dia_semana": weekday, "hora_inicio": "09:00", "hora_fin": "16:00", "activo": True},
               201, fisio.pk)


def clinical_bundle(booking, key, professional, start):
    consult = Consulta.objects.filter(cita=booking).first()
    if consult is None:
        with clock(start):
            invoke(clinical.consultas_collection, "POST", professional, {"citaId": booking.pk}, 201)
        consult = Consulta.objects.get(cita=booking)
    if booking.estado == Cita.Estado.FINALIZADA:
        return
    with clock(start + timedelta(minutes=5)):
        if not consult.valoracion_inicial or not consult.diagnostico:
            invoke(clinical.consulta_valoracion, "PATCH", professional,
                   {"valoracionInicial": f"Valoracion ficticia {key}", "diagnostico": f"Diagnostico ficticio {key}",
                    "informacionAtencion": "Atencion QA simulada", "observaciones": f"QA_PRIV_CONS_{key}"},
                   200, consult.pk)
        if not Tratamiento.objects.filter(consulta=consult).exists():
            invoke(treatment.tratamientos_consulta, "POST", professional,
                   {"nombre": f"Tratamiento ficticio {key}", "descripcion": "Descripcion QA",
                    "objetivo": "Objetivo QA", "fecha_inicio": booking.fecha.isoformat(),
                    "fecha_fin": (booking.fecha + timedelta(days=7)).isoformat(), "activo": True},
                   201, consult.pk)
        if not Progreso.objects.filter(consulta=consult).exists():
            invoke(progress.progreso_consulta, "POST", professional,
                   {"movilidad": f"Movilidad ficticia {key}", "nivel_dolor": 3, "avances": "Avances QA",
                    "observaciones": f"QA_PRIV_PROG_{key}", "recomendaciones": "Recomendaciones ficticias QA"},
                   201, consult.pk)
        if not Receta.objects.filter(consulta=consult).exists():
            invoke(recipes.collection, "POST", professional,
                   {"indicaciones": f"Indicaciones ficticias {key}", "ejercicios": "Ejercicios QA simulados",
                    "frecuencia": "Solo para pruebas"}, 201, consult.pk)
    with clock(start + timedelta(minutes=booking.duracion_minutos)):
        invoke(clinical.consulta_finalizar, "POST", professional,
               {"costoFinal": str(booking.costo_estimado)}, 200, consult.pk)


def booking_fixture(key):
    owner, day, hour, expected, rated, service = SPECS[key]
    patient, professional = actor(owner), actor("F")
    fisio = professional.perfil.fisioterapeuta
    product = Servicio.objects.get(nombre=SERVICES[service][0])
    reason = MotivoConsulta.objects.get(nombre=REASON)
    start = localstamp(day, hour)
    # Historical records have a simulated booking date before the slot.
    scheduled_at = start - timedelta(days=1) if expected == "FINALIZADA" else None
    tag = PREFIX + key
    booking = Cita.objects.filter(observaciones=tag).first()
    if booking is None:
        with clock(scheduled_at):
            invoke(appointments.citas_collection, "POST", patient,
                   {"physiotherapistId": str(fisio.pk), "serviceId": str(product.pk), "motivo": str(reason.pk),
                    "date": day.isoformat(), "time": time(hour).strftime("%H:%M"), "observaciones": tag}, 201)
        booking = Cita.objects.get(observaciones=tag)
    ensure(booking.paciente_id == patient.perfil.paciente.pk and booking.fisioterapeuta_id == fisio.pk
           and booking.fecha == day and booking.hora == time(hour) and booking.servicio_id == product.pk,
           "Una cita existente no coincide con el fixture.")
    if expected in ("CONFIRMADA", "FINALIZADA") and booking.estado == Cita.Estado.PROGRAMADA:
        with clock(scheduled_at + timedelta(minutes=10) if scheduled_at else None):
            invoke(appointments.cita_estado, "PATCH", actor("ADMIN"), {"estado": "CONFIRMADA"}, 200, booking.pk)
        booking.refresh_from_db()
    if expected == "FINALIZADA":
        clinical_bundle(booking, key, professional, start)
        booking.refresh_from_db()
    if expected == "CANCELADA" and booking.estado == Cita.Estado.PROGRAMADA:
        invoke(appointments.cita_estado, "PATCH", patient,
               {"estado": "CANCELADA", "motivo_cancelacion": "cambio_horario"}, 200, booking.pk)
        booking.refresh_from_db()
    ensure(booking.estado == expected, "La cita no quedo en el estado previsto.")
    if rated and not Calificacion.objects.filter(cita=booking).exists():
        with clock(start + timedelta(minutes=booking.duracion_minutos + 5)):
            invoke(rating.registrar, "POST", patient,
                   {"puntuacion": 4, "comentario": "Calificacion previa ficticia QA"}, 201, booking.pk)
    print(f"Fixture {key}: cita {booking.pk}, {booking.estado}, titular {owner}.", flush=True)


def read_one_notification(owner):
    patient = actor(owner)
    own = Notificacion.objects.filter(usuario=patient.perfil)
    if not own.filter(leida=True).exists():
        row = own.filter(leida=False).order_by("fecha_creacion", "pk").first()
        ensure(row is not None, "No hay notificaciones de cita para el paciente.")
        invoke(notifications.leer, "POST", patient, {}, 200, row.pk)
    ensure(own.filter(leida=True, fecha_lectura__isnull=False).exists() and own.filter(leida=False).exists(),
           "No quedaron notificaciones en ambos estados.")


def seed():
    ensure(not User.objects.exclude(username__in=[value[0] for value in ACCOUNTS.values()]).exists(),
           "La base contiene cuentas fuera de esta campana.")
    ensure(not Cita.objects.exclude(observaciones__startswith=PREFIX).exists(),
           "La base contiene citas fuera del conjunto de preparacion.")
    tasks = (
        [(account, key) for key in ACCOUNTS]
        + [(catalog, key) for key in SERVICES]
        + [(add_reason, None)]
        + [(schedule, day) for day in sorted({PAST.isoweekday(), FUTURE.isoweekday()})]
        + [(booking_fixture, key) for key in SPECS]
        + [(read_one_notification, key) for key in ("A", "B")]
    )
    failures = 0
    for function, key in tasks:
        try:
            function() if key is None else function(key)
        except Exception as error:
            failures += 1
            details = str(error) if isinstance(error, Problem) else type(error).__name__
            if isinstance(error, ValidationError) and hasattr(error, "error_dict"):
                details += " campos: " + ", ".join(sorted(error.error_dict))
            print(f"BLOQUEO {function.__name__} {key}: {details}", flush=True)
    return failures


def verify():
    with connection.cursor() as cursor:
        cursor.execute("PRAGMA query_only = ON")
        cursor.execute("PRAGMA integrity_check")
        ensure(cursor.fetchall() == [("ok",)], "SQLite integrity_check con incidencias.")
        cursor.execute("PRAGMA foreign_key_check")
        ensure(not cursor.fetchall(), "Se encontraron claves foraneas invalidas.")
    ensure(User.objects.count() == PerfilUsuario.objects.count() == 4, "Se esperaban cuatro cuentas y perfiles.")
    ensure(Paciente.objects.count() == 2 and Fisioterapeuta.objects.count() == 1, "Registros principales inesperados.")
    ensure(Servicio.objects.count() == 2 and HorarioDisponible.objects.count() == 2, "Catalogo u horarios incompletos.")
    ensure(Cita.objects.count() == len(SPECS), "Cantidad inesperada de citas QA.")
    ensure(Consulta.objects.count() == Tratamiento.objects.count() == Progreso.objects.count() == Receta.objects.count() == 3,
           "Faltan registros clinicos o hay duplicados.")
    ensure(Calificacion.objects.count() == 1, "Cantidad inesperada de calificaciones.")
    for owner, (username, role) in ACCOUNTS.items():
        row = actor(owner)
        ensure(row.is_active and row.perfil.activo and row.perfil.rol == role
               and not row.is_staff and not row.is_superuser and row.has_usable_password(), "Cuenta de QA no valida.")
        print(f"Cuenta {owner}: {username}; usuario {row.pk}; perfil {row.perfil.pk}; {role}.")
    patient_ids = {}
    for owner in ("A", "B"):
        current = actor(owner).perfil
        patient = current.paciente
        ensure(patient.activo and patient.usuario_id == current.pk, "Perfil de paciente mal relacionado.")
        patient_ids[owner] = patient.pk
        own = Notificacion.objects.filter(usuario=current)
        read = list(own.filter(leida=True, fecha_lectura__isnull=False).values_list("pk", flat=True))
        unread = list(own.filter(leida=False, fecha_lectura__isnull=True).values_list("pk", flat=True))
        ensure(read and unread and len(read) + len(unread) == own.count(), "Estado de lectura incoherente.")
        print(f"Paciente {owner}: expediente {patient.pk}; notificaciones leidas {read}, pendientes {unread}.")
    ensure(patient_ids["A"] != patient_ids["B"], "Expedientes de A/B no son independientes.")
    fisio = actor("F").perfil.fisioterapeuta
    ensure(fisio.activo and fisio.usuario_id == actor("F").perfil.pk, "Profesional de QA malo.")
    print(f"Profesional QA: registro {fisio.pk}.")
    for key, (owner, day, hour, expected, rated, service) in SPECS.items():
        row = Cita.objects.get(observaciones=PREFIX + key)
        product, price, length = SERVICES[service]
        ensure(row.paciente_id == patient_ids[owner] and row.fisioterapeuta_id == fisio.pk
               and row.estado == expected and row.fecha == day and row.hora == time(hour)
               and row.servicio.nombre == product and row.servicio.activo and row.motivo.nombre == REASON
               and row.costo_estimado == Decimal(price) and row.duracion_minutos == length, "Datos de cita incorrectos.")
        ensure(HorarioDisponible.objects.filter(fisioterapeuta=fisio, dia_semana=day.isoweekday(),
                                               activo=True, hora_inicio=time(9), hora_fin=time(16)).exists(),
               "Cita fuera de la jornada QA.")
        ensure(Calificacion.objects.filter(cita=row).exists() == rated, "Elegibilidad de calificacion inesperada.")
        ensure(bool(row.motivo_cancelacion) == (expected == "CANCELADA"), "Cancelacion incoherente.")
        if expected == "FINALIZADA":
            consult = Consulta.objects.get(cita=row)
            start = localstamp(day, hour)
            ensure(consult.fecha_inicio >= start and consult.fecha_finalizacion >= consult.fecha_inicio
                   and row.fecha_creacion < start and row.costo_final == row.costo_estimado
                   and consult.valoracion_inicial and consult.diagnostico
                   and consult.observaciones == f"QA_PRIV_CONS_{key}", "Secuencia clinica invalida.")
            plan = Tratamiento.objects.get(consulta=consult)
            prog = Progreso.objects.get(consulta=consult)
            rx = Receta.objects.get(consulta=consult)
            ensure(plan.fecha_inicio == day and plan.fecha_fin >= plan.fecha_inicio and plan.activo
                   and prog.observaciones == f"QA_PRIV_PROG_{key}" and prog.nivel_dolor == 3
                   and rx.indicaciones == f"Indicaciones ficticias {key}", "Registros clinicos no coincidentes.")
            print(f"{key}: cita {row.pk}; {row.estado}; {day} {hour:02}:00; consulta {consult.pk}; "
                  f"tratamiento {plan.pk}; progreso {prog.pk}; receta {rx.pk}; "
                  f"calificacion {Calificacion.objects.filter(cita=row).values_list('pk', flat=True).first()}.")
        else:
            ensure(not Consulta.objects.filter(cita=row).exists() and row.costo_final is None,
                   "Una cita no atendida contiene datos de cierre.")
            print(f"{key}: cita {row.pk}; {row.estado}; {day} {hour:02}:00.")
    for row in Servicio.objects.order_by("pk"):
        print(f"Servicio {row.pk}: {row.nombre}; {row.precio_base}; {row.duracion_minutos} min.")
    for row in HorarioDisponible.objects.order_by("pk"):
        print(f"Horario {row.pk}: dia ISO {row.dia_semana}, {row.hora_inicio:%H:%M}-{row.hora_fin:%H:%M}.")
    print("Integridad SQLite, claves foraneas y relaciones de fixtures verificadas.")


mode = sys.argv[1]
try:
    if mode == "fixture-seed":
        raise SystemExit(bool(seed()))
    if mode == "fixture-verify":
        verify()
    else:
        raise SystemExit("Modo no permitido.")
except Problem as error:
    print(f"BLOQUEO de verificacion: {error}", flush=True)
    sys.exit(1)
except Exception as error:
    print(f"BLOQUEO de verificacion: {type(error).__name__}", flush=True)
    sys.exit(1)
finally:
    connection.close()
