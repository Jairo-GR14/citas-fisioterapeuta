"""Inicializa solo una base nueva y verifica identidad antes de cualquier escritura."""
import json
import os
from pathlib import Path
import sys
from datetime import timedelta, datetime, time

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
os.environ["DJANGO_SETTINGS_MODULE"] = "qa_settings"
import django
django.setup()
from django.conf import settings
from django.db import connection
from django.core.management import call_command

db = Path(settings.DATABASES["default"]["NAME"]).resolve()
assert db == Path(os.environ["QA_ADMIN_RUN_DIR"]).resolve() / "qa-admin.sqlite3"
assert db != ROOT / "db.sqlite3" and not db.exists(), "No se reutiliza una base existente"
assert settings.SECRET_KEY == os.environ["QA_ADMIN_DJANGO_KEY"]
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
from calificaciones.models import Calificacion
from notificaciones.models import Notificacion
from consultas.models import Consulta
from tratamientos.models import Tratamiento
from progreso.models import Progreso

password = os.environ["QA_ADMIN_PASSWORD"]
def account(username, role, first, last, superuser=False):
    user = User.objects.create_user(username=username, password=password, first_name=first,
                                   last_name=last, email=username+"@example.invalid",
                                   is_superuser=superuser, is_staff=superuser)
    profile, _ = PerfilUsuario.objects.get_or_create(usuario=user, defaults={"rol": role, "telefono": "5550101234"})
    return user, profile

admin, profile = account("qa.admin", "ADMINISTRADOR", "JairoQA", "Administrador")
other, other_profile = account("qa.admin.other", "ADMINISTRADOR", "OtroQA", "Administrador")
# Superusuario sin perfil: caso válido contemplado por auth y dashboard.
su = User.objects.create_superuser("qa.super", "qa.super@example.invalid", password)
PerfilUsuario.objects.filter(usuario=su).delete()
_, pp = account("qa.patient", "PACIENTE", "ÁngelaQA", "López Prueba")
patient, _ = Paciente.objects.get_or_create(usuario=pp)
patient.antecedentes_medicos = "QA_PRIVATE_CLINICAL_SENTINEL"
patient.save()
_, fp = account("qa.physio", "FISIOTERAPEUTA", "ElenaQA", "Profesional")
physio, _ = Fisioterapeuta.objects.get_or_create(usuario=fp, defaults={"cedula_profesional": "QA-ADMIN-CED"})
for day in range(1, 8):
    HorarioDisponible.objects.create(fisioterapeuta=physio, dia_semana=day, hora_inicio="08:00", hora_fin="18:00")
service = Servicio.objects.create(nombre="QA Terapia base", descripcion="Servicio ficticio", precio_base="450.25", duracion_minutos=60)
reason = MotivoConsulta.objects.create(nombre="QA Rehabilitación")
today = timezone.localdate()
future = today + timedelta(days=14)
ids = {}
dates = {"PROGRAMADA": future, "CONFIRMADA": future + timedelta(days=1),
         "EN_PROCESO": today, "FINALIZADA": today-timedelta(days=3),
         "CANCELADA": today-timedelta(days=2)}
for index, state in enumerate(Cita.Estado.values):
    cita = Cita.objects.create(paciente=patient, fisioterapeuta=physio, servicio=service, motivo=reason,
        fecha=dates[state], hora="10:00", estado=state, costo_estimado="450.25",
        costo_final="321.45" if state == "FINALIZADA" else None, observaciones="QA_PRIVATE_CLINICAL_SENTINEL")
    ids[state] = cita.pk
    if state == "FINALIZADA":
        Calificacion.objects.create(cita=cita, puntuacion=4, comentario="Ficticio")
for title in ["QA Aviso uno", "QA Aviso dos"]:
    Notificacion.objects.create(usuario=profile, titulo=title, mensaje="Notificación ficticia")
foreign = Notificacion.objects.create(usuario=other_profile, titulo="QA AJENA", mensaje="Solo otra cuenta")
stamp=lambda day,hour: timezone.make_aware(datetime.combine(day,time(hour)))
clinical = Consulta.objects.create(cita_id=ids["EN_PROCESO"], valoracion_inicial="QA_PRIVATE_CLINICAL_SENTINEL",
                                  fecha_inicio=stamp(today,10))
treatment = Tratamiento.objects.create(consulta=clinical, nombre="QA privado", descripcion="QA_PRIVATE_CLINICAL_SENTINEL")
progress = Progreso.objects.create(consulta=clinical, movilidad="QA inicial", nivel_dolor=3)
# Recurso vacío para POST progreso y recurso existente con revisión exacta para PATCH.
extra = Cita.objects.create(paciente=patient, fisioterapeuta=physio, servicio=service, motivo=reason,
    fecha=today,hora="13:00",estado="EN_PROCESO",costo_estimado="450.25")
empty_clinical = Consulta.objects.create(cita=extra,fecha_inicio=stamp(today,13))
unrated = Cita.objects.create(paciente=patient, fisioterapeuta=physio, servicio=service, motivo=reason,
    fecha=today-timedelta(days=4),hora="11:00",estado="FINALIZADA",costo_estimado="450.25",costo_final="123.55")
Consulta.objects.create(cita_id=ids["FINALIZADA"],fecha_inicio=stamp(dates["FINALIZADA"],10),
                        fecha_finalizacion=stamp(dates["FINALIZADA"],11))
Consulta.objects.create(cita=unrated,fecha_inicio=stamp(unrated.fecha,11),fecha_finalizacion=stamp(unrated.fecha,12))
manifest = {"patient": patient.pk, "physio": physio.pk, "service": service.pk, "reason": reason.pk,
            "appointments": ids, "date": future.isoformat(), "foreignNotification": foreign.pk,
            "consultation": clinical.pk, "treatment": treatment.pk,
            "emptyConsultation": empty_clinical.pk, "unratedAppointment": unrated.pk,
            "treatmentRevision": treatment.fecha_actualizacion.isoformat(),
            "progressRevision": progress.fecha_actualizacion.isoformat(),
            "today": today.isoformat(), "appointmentDates": {k:v.isoformat() for k,v in dates.items()},
            "statusCounts": {"PROGRAMADA":1,"CONFIRMADA":1,"EN_PROCESO":2,"FINALIZADA":2,"CANCELADA":1},
            "database": str(db), "baseline": {"patients": 1, "physiotherapists": 1, "services": 1,
            "appointments": 7, "totalFinalCompletedCents": 44500, "averageRating": 4}}
# Valida cuerpos positivos contra los formularios reales SIN escribir ni ejecutar otros roles.
from tratamientos.forms import TratamientoForm
from progreso.forms import ProgresoForm
from recetas.forms import RecetaForm
payloads = {
    "treatment": {"nombre":"QA tratamiento válido","descripcion":"Descripción ficticia completa",
                  "objetivo":"Mejorar movilidad ficticia","fecha_inicio":today.isoformat(),
                  "fecha_fin":future.isoformat(),"activo":True},
    "progress": {"movilidad":"Movilidad ficticia","nivel_dolor":2,"ejercicios_realizados":"Ejercicios ficticios",
                 "avances":"Avances ficticios","observaciones":"Nota ficticia","recomendaciones":"Reposo ficticio"},
    "recipe": {"indicaciones":"Indicaciones ficticias completas","ejercicios":"Movilidad suave",
               "repeticiones":"2 series","frecuencia":"Diaria","duracion":"Una semana",
               "recomendaciones":"Solo QA","restricciones":"Ninguna ficticia"}
}
for form, data in [(TratamientoForm,payloads["treatment"]),(ProgresoForm,payloads["progress"]),(RecetaForm,payloads["recipe"])]:
    assert form(data).is_valid(), "Cuerpo de seguridad no válido según formulario real"
manifest["validPayloads"] = payloads
assert dates["FINALIZADA"] < today < dates["PROGRAMADA"] and dates["EN_PROCESO"] == today
(db.parent / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
print("Datos ficticios sembrados; credenciales no registradas.")
