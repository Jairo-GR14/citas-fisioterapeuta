"""Inicializa solo una base nueva y verifica identidad antes de cualquier escritura."""
import json
import os
from pathlib import Path
import sys
from datetime import date, timedelta, datetime, time

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
os.environ["DJANGO_SETTINGS_MODULE"] = "qa_settings"
import django
django.setup()
from django.conf import settings
from django.db import connection
from django.core.management import call_command

db = Path(settings.DATABASES["default"]["NAME"]).resolve()
assert db == Path(os.environ["QA_REC_RUN_DIR"]).resolve() / "qa-recepcionista.sqlite3"
assert db != ROOT / "db.sqlite3" and not db.exists(), "No se reutiliza una base existente"
assert settings.SECRET_KEY == os.environ["QA_REC_DJANGO_KEY"]
assert settings.CACHES["default"]["BACKEND"] == "django.core.cache.backends.locmem.LocMemCache"
assert settings.MAILERS["default"]["BACKEND"] == "django.core.mail.backends.locmem.EmailBackend"
assert settings.SESSION_ENGINE == "django.contrib.sessions.backends.db"
assert settings.STORAGES["default"]["BACKEND"] == "django.core.files.storage.FileSystemStorage"
assert Path(settings.MEDIA_ROOT).is_relative_to(db.parent)
assert set(settings.ALLOWED_HOSTS) <= {"127.0.0.1","localhost","testserver"}
with connection.cursor() as cursor:
    cursor.execute("PRAGMA database_list")
    assert Path(cursor.fetchone()[2]).resolve() == db
print("Identidad SQLite QA verificada; base nueva, no habitual.")
(db.parent/"qa-settings-check.json").write_text(json.dumps({
    "databaseIdentityVerified":True,"engine":settings.DATABASES["default"]["ENGINE"],
    "databaseFile":db.name,"qaSecretOnly":True,"cache":"locmem","mail":"locmem",
    "storage":"filesystem-under-QA-private","session":"QA-database","externalServicesConfigured":False,
    "allowedHosts":settings.ALLOWED_HOSTS}),encoding="utf-8")
call_command("migrate", verbosity=0, interactive=False)
from django.contrib.auth.models import User
from django.utils import timezone
from usuarios.models import PerfilUsuario
from pacientes.models import Paciente
from fisioterapeutas.models import Fisioterapeuta, HorarioDisponible
from precios.models import Servicio
from citas.models import Cita, MotivoConsulta
from notificaciones.models import Notificacion
from consultas.models import Consulta
from tratamientos.models import Tratamiento
from progreso.models import Progreso

password = os.environ["QA_REC_PASSWORD"]
def account(username, role, first, last):
    user = User.objects.create_user(username=username, password=password, first_name=first,
                                   last_name=last, email=username+"@example.invalid")
    profile, _ = PerfilUsuario.objects.get_or_create(usuario=user, defaults={"rol": role, "telefono": "5550101234"})
    return user, profile

recep, recep_profile = account("qa.recep", "RECEPCIONISTA", "Recepción", "QA Recepción")
other, other_profile = account("qa.recep.other", "RECEPCIONISTA", "Otra", "QA Recepción")
_, patient_profile = account("qa.patient", "PACIENTE", "ÁngelaQA", "López Prueba")
patient = Paciente.objects.create(usuario=patient_profile, fecha_nacimiento=date(1990, 5, 10),
    direccion="Calle Ficticia 1", contacto_emergencia="Contacto QA", telefono_emergencia="5550000000")
patient.antecedentes_medicos = "QA_PRIVATE_CLINICAL_SENTINEL"
patient.save()
_, patient2_profile = account("qa.patient2", "PACIENTE", "BrunoQA", "Pérez Prueba")
patient2 = Paciente.objects.create(usuario=patient2_profile, fecha_nacimiento=date(1988, 2, 20),
    direccion="Avenida Ficticia 2", telefono_emergencia="5550000001")
_, physio_profile = account("qa.physio", "FISIOTERAPEUTA", "ElenaQA", "Profesional")
physio = Fisioterapeuta.objects.create(usuario=physio_profile, especialidad="Rehabilitación ficticia",
    cedula_profesional="QA-123", descripcion="Perfil profesional ficticio")
schedules = []
for day in range(1, 8):
    schedules.append(HorarioDisponible.objects.create(fisioterapeuta=physio, dia_semana=day,
        hora_inicio="08:00", hora_fin="18:00"))
service = Servicio.objects.create(nombre="QA Terapia base", descripcion="Servicio ficticio",
    precio_base="450.25", duracion_minutos=60)
reason = MotivoConsulta.objects.create(nombre="QA Rehabilitación")
today = timezone.localdate()
future = today + timedelta(days=14)
confirmed_date = future + timedelta(days=1)
booking_date = today + timedelta(days=20)
ids = {}
dates = {"PROGRAMADA": future, "CONFIRMADA": confirmed_date,
         "EN_PROCESO": today, "FINALIZADA": today-timedelta(days=3),
         "CANCELADA": today-timedelta(days=2)}
times = {"PROGRAMADA": "10:00", "CONFIRMADA": "11:00", "EN_PROCESO": "10:00",
         "FINALIZADA": "10:00", "CANCELADA": "09:00"}
for state in Cita.Estado.values:
    cita = Cita.objects.create(paciente=patient, fisioterapeuta=physio, servicio=service, motivo=reason,
        fecha=dates[state], hora=times[state], estado=state, costo_estimado="450.25",
        costo_final="321.45" if state == "FINALIZADA" else None,
        observaciones="QA_PRIVATE_CLINICAL_SENTINEL")
    ids[state] = cita.pk
stamp = lambda day, hour: timezone.make_aware(datetime.combine(day, time(hour)))
clinical = Consulta.objects.create(cita_id=ids["EN_PROCESO"],
    valoracion_inicial="QA_PRIVATE_CLINICAL_SENTINEL", diagnostico="Diagnóstico ficticio privado",
    fecha_inicio=stamp(today, 10))
treatment = Tratamiento.objects.create(consulta=clinical, nombre="QA privado",
    descripcion="QA_PRIVATE_CLINICAL_SENTINEL")
progress = Progreso.objects.create(consulta=clinical, movilidad="QA inicial", nivel_dolor=3)
notices = []
for title in ["QA Aviso recepción uno", "QA Aviso recepción dos"]:
    notices.append(Notificacion.objects.create(usuario=recep_profile, titulo=title, mensaje="Notificación ficticia"))
foreign = Notificacion.objects.create(usuario=other_profile, titulo="QA AJENA", mensaje="Solo otra cuenta")

manifest = {
    "patient": patient.pk, "patient2": patient2.pk, "physio": physio.pk,
    "service": service.pk, "reason": reason.pk, "appointments": ids,
    "schedule": schedules[0].pk, "date": future.isoformat(),
    "confirmedDate": confirmed_date.isoformat(), "bookingDate": booking_date.isoformat(),
    "today": today.isoformat(), "appointmentDates": {k: v.isoformat() for k, v in dates.items()},
    "foreignNotification": foreign.pk, "notifications": [n.pk for n in notices],
    "consultation": clinical.pk, "treatment": treatment.pk,
    "treatmentRevision": treatment.fecha_actualizacion.isoformat(),
    "progressRevision": progress.fecha_actualizacion.isoformat(),
    "dashboard": {"citas_hoy": 1, "total_pacientes": 2, "citas_pendientes": 2},
    "statusCounts": {"PROGRAMADA": 1, "CONFIRMADA": 1, "EN_PROCESO": 1, "FINALIZADA": 1, "CANCELADA": 1},
    "baseline": {"patients": 2, "physiotherapists": 1, "services": 1, "appointments": 5,
                 "notifications": 3, "totalFinalCompletedCents": 32145},
    "database": str(db),
    "validPayloads": {
        "patientCreate": {"nombre":"QA Alta Recepción","apellidos":"Prueba Ficticia",
            "username":"qa.alta.recepcion","email":"qa.alta.recepcion@example.invalid","password1":"Ficticio-QA-2026!x",
            "password2":"Ficticio-QA-2026!x","telefono":"5550112233","fecha_nacimiento":"1990-05-10"},
        "patientEdit": {"nombre":"ÁngelaQA","apellidos":"López Prueba","email":"qa.patient@example.invalid",
            "telefono":"5550101234","fecha_nacimiento":"1990-05-10","direccion":"Calle Ficticia 1",
            "contacto_emergencia":"Contacto QA","telefono_emergencia":"5550000000"},
        "physioCreate": {"username":"qa.invalid.physio","password1":"Ficticio-QA-2026!x",
            "password2":"Ficticio-QA-2026!x","nombre":"QA Intento","apellidos":"Fisioterapeuta",
            "email":"qa.invalid.physio@example.invalid","telefono":"5550112244",
            "especialidad":"Ficticia","cedula_profesional":"QA-999","descripcion":"Intento ficticio"},
        "physioEdit": {"nombre":"ElenaQA","apellidos":"Profesional","email":"qa.physio@example.invalid",
            "telefono":"5550101234","especialidad":"Rehabilitación ficticia",
            "cedula_profesional":"QA-123","descripcion":"Perfil profesional ficticio"},
        "serviceCreate": {"nombre":"QA Intento Servicio","descripcion":"Servicio ficticio",
            "precio_base":"10.00","duracion_minutos":30},
        "serviceEdit": {"nombre":"QA Terapia base","descripcion":"Servicio ficticio editado",
            "precio_base":"450.25","duracion_minutos":60},
        "scheduleCreate": {"dia_semana":7,"hora_inicio":"20:00","hora_fin":"21:00","activo":True},
        "scheduleEdit": {"dia_semana":1,"hora_inicio":"08:00","hora_fin":"18:00","activo":True},
        "appointmentCreate": {"patientId":str(patient.pk),"physiotherapistId":str(physio.pk),
            "serviceId":str(service.pk),"motivo":str(reason.pk),"date":booking_date.isoformat(),"time":"12:00"},
        "valoracion": {"valoracion_inicial":"Valoración ficticia completa","diagnostico":"Diagnóstico ficticio",
            "informacion_atencion":"Información ficticia completa","observaciones":"Nota ficticia"},
        "treatment": {"nombre":"QA tratamiento válido","descripcion":"Descripción ficticia completa",
            "objetivo":"Mejorar movilidad ficticia","fecha_inicio":today.isoformat(),
            "fecha_fin":future.isoformat(),"activo":True},
        "progress": {"movilidad":"Movilidad ficticia","nivel_dolor":2,"ejercicios_realizados":"Ejercicios ficticios",
            "avances":"Avances ficticios","observaciones":"Nota ficticia","recomendaciones":"Reposo ficticio"},
        "recipe": {"indicaciones":"Indicaciones ficticias completas","ejercicios":"Movilidad suave",
            "repeticiones":"2 series","frecuencia":"Diaria","duracion":"Una semana",
            "recomendaciones":"Solo QA","restricciones":"Ninguna ficticia"},
        "rating": {"puntuacion":5,"comentario":"Calificación ficticia válida"},
    },
}
assert dates["FINALIZADA"] < today < dates["PROGRAMADA"] and dates["EN_PROCESO"] == today
(db.parent / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
print("Datos ficticios sembrados; credenciales no registradas.")
