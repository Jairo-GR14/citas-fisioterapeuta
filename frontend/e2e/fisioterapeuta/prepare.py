"""Prepara PostgreSQL QA exclusivo, verifica aislamiento y siembra datos ficticios para fisioterapeuta."""
import json, os, sys, subprocess
from pathlib import Path
from datetime import timedelta, datetime, time

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(Path(__file__).resolve().parent))
os.environ["DJANGO_SETTINGS_MODULE"] = "qa_settings"
import django
django.setup()
from django.conf import settings
from django.db import connection
from django.core.management import call_command

QA_DIR = Path(os.environ["QA_FISIO_RUN_DIR"]).resolve()
MARKER = QA_DIR / "QA_ONLY"
assert QA_DIR.exists() and MARKER.read_text() == "FISIO_PHYSIO_E2E"
db = settings.DATABASES["default"]
name, user, host, port = db["NAME"], db["USER"], db["HOST"], str(db["PORT"])
container = os.environ.get("QA_FISIO_DB_CONTAINER", "jgr-fisio-postgres-qa-kevin")
volume = os.environ.get("QA_FISIO_DB_VOLUME", "jgr-fisio-postgres-qa-kevin-data")
# Validación estricta antes de tocar cualquier conexión.
if (db["ENGINE"], name, user, host, port, container, volume) != (
    "django.db.backends.postgresql", "fisio_citas_qa_kevin", "fisio_qa_kevin", "127.0.0.1", "55435",
    "jgr-fisio-postgres-qa-kevin", "jgr-fisio-postgres-qa-kevin-data"):
    raise RuntimeError("Configuración QA no coincide con la lista autorizada")

def run(cmd, check=True, capture=True):
    r = subprocess.run(cmd, capture_output=capture, text=True)
    if check and r.returncode != 0:
        raise RuntimeError(f"Comando QA falló ({cmd[0]}): {(r.stderr or r.stdout).strip()[:300]}")
    return r

# No compartir el volumen con el contenedor de desarrollo (consulta de solo lectura).
dev = subprocess.run(["docker", "inspect", "jgr-fisio-postgres", "--format", "{{json .Mounts}}"], capture_output=True, text=True)
if dev.returncode == 0:
    dev_mounts = json.loads(dev.stdout)
    if any(m.get("Name") == volume or Path(m.get("Source", "")).name == volume for m in dev_mounts):
        raise RuntimeError("El volumen QA coincide con un montaje de desarrollo")
elif "no such" not in dev.stderr.lower():
    raise RuntimeError("No se pudo comprobar el aislamiento del contenedor de desarrollo")

# Contenedor dedicado QA: se crea solo si no existe. Nunca toca contenedor dev.
inspect = subprocess.run(["docker", "inspect", container], capture_output=True, text=True)
if inspect.returncode != 0:
    run(["docker", "run", "-d",
         "--name", container,
         "-e", f"POSTGRES_DB={name}",
         "-e", f"POSTGRES_USER={user}",
         "-e", f"POSTGRES_PASSWORD={db['PASSWORD']}",
         "-p", f"{host}:{port}:5432",
         "-v", f"{volume}:/var/lib/postgresql/data",
         "postgres:16-alpine"])
else:
    meta = json.loads(inspect.stdout)[0]
    image = ((meta.get("Config") or {}).get("Image") or "").lower()
    mounts = meta.get("Mounts") or []
    binds = [m.get("Name") or m.get("Source") or "" for m in mounts]
    port_bindings = (((meta.get("HostConfig") or {}).get("PortBindings") or {}).get("5432/tcp") or [])
    bound = [f"{b.get('HostIp','')}:{b.get('HostPort','')}" for b in port_bindings]
    env = (meta.get("Config") or {}).get("Env") or []
    assert "postgres:16" in image
    if len(mounts) != 1 or not any(m.get("Type") == "volume" and m.get("Name") == volume
            and m.get("Destination") == "/var/lib/postgresql/data" for m in mounts):
        raise RuntimeError("Volumen del contenedor QA no coincide exactamente")
    assert f"{host}:{port}" in bound or f"127.0.0.1:{port}" in bound, "Puerto del contenedor QA no coincide"
    assert f"POSTGRES_DB={name}" in env
    assert f"POSTGRES_USER={user}" in env

# Esperar readiness del contenedor QA.
ready = False
for _ in range(30):
    probe = subprocess.run(["docker", "exec", container, "pg_isready", "-U", user, "-d", name], capture_output=True, text=True)
    if probe.returncode == 0:
        ready = True
        break
    import time as _t; _t.sleep(1)
assert ready, "PostgreSQL QA no respondió a pg_isready"

# Verificación de identidad real de conexión (antes de migrate).
with connection.cursor() as cursor:
    cursor.execute("SELECT current_database(), current_user, inet_server_addr()::text, inet_server_port()::text")
    current_db, current_user, current_addr, current_port = cursor.fetchone()
    cursor.execute("SELECT 1")
assert current_db == name, "Conectado a una base distinta a la QA"
assert current_user == user, "Usuario PostgreSQL inesperado"
assert str(current_port) == str(port) or str(current_port) == "5432"
# Protección extra: negar nombres/hosts de desarrollo.
assert current_db != "fisio_citas"

# La base QA debe pertenecer exclusivamente a esta suite aislada.
with connection.cursor() as cursor:
    cursor.execute("""SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'""")
    table_count = cursor.fetchone()[0]
state_file = QA_DIR / "qa-db-state.json"
state = {"db":name,"container":container,"volume":volume,"port":port,"host":host,"verified":True}
# Se acepta DB vacía o DB QA ya inicializada, pero SOLO tras verificar identidad real de la conexión.
if state_file.exists():
    prev = json.loads(state_file.read_text(encoding="utf-8"))
    assert prev.get("db") == name and prev.get("container") == container and prev.get("volume") == volume
state_file.write_text(json.dumps(state, ensure_ascii=False), encoding="utf-8")

(QA_DIR / "qa-db-check.json").write_text(json.dumps({
    "engine": db["ENGINE"], "database": name, "user": user, "host": host, "port": port,
    "container": container, "volume": volume, "isolated": True,
    "currentDatabase": current_db, "currentUser": current_user, "serverPort": str(current_port),
}, ensure_ascii=False), encoding="utf-8")

# Migraciones sobre DB QA aislada (no sobre fisio_citas).
call_command("migrate", verbosity=0, interactive=False)
# Limpiar solo la DB QA verificada para dejar estado determinista por módulo.
call_command('flush', verbosity=0, interactive=False)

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
from recetas.models import Receta

password = os.environ["QA_FISIO_PASSWORD"]
def account(username, role, first, last, email=None, superuser=False):
    u = User.objects.create_user(username=username, password=password, first_name=first,
                                 last_name=last, email=email or f"{username}@example.invalid",
                                 is_superuser=superuser, is_staff=superuser)
    p, _ = PerfilUsuario.objects.get_or_create(usuario=u, defaults={"rol": role, "telefono": "5550109999"})
    return u, p

admin_u, admin_p = account("qa.admin", "ADMINISTRADOR", "AdminQA", "Control")
recep_u, recep_p = account("qa.recepcion", "RECEPCIONISTA", "RecepQA", "Control")
physio_u, physio_p = account("qa.physio", "FISIOTERAPEUTA", "ElenaQA", "Fisio")
other_physio_u, other_physio_p = account("qa.physio.other", "FISIOTERAPEUTA", "MarioQA", "Ajeno")
patient_u, patient_p = account("qa.patient", "PACIENTE", "AngelaQA", "Paciente")
other_patient_u, other_patient_p = account("qa.patient.other", "PACIENTE", "LuisQA", "Ajeno")

patient, _ = Paciente.objects.get_or_create(usuario=patient_p)
patient.antecedentes_medicos = "QA_PRIVATE_CLINICAL_SENTINEL"
patient.save()
other_patient, _ = Paciente.objects.get_or_create(usuario=other_patient_p)
other_patient.antecedentes_medicos = "QA_PRIVATE_OTHER_PATIENT"
other_patient.save()
physio, _ = Fisioterapeuta.objects.get_or_create(usuario=physio_p, defaults={"cedula_profesional": "QA-FISIO-CED"})
other_physio, _ = Fisioterapeuta.objects.get_or_create(usuario=other_physio_p, defaults={"cedula_profesional": "QA-FISIO-OTRO-CED"})
for day in range(1, 8):
    HorarioDisponible.objects.create(fisioterapeuta=physio, dia_semana=day, hora_inicio="08:00", hora_fin="18:00")
    HorarioDisponible.objects.create(fisioterapeuta=other_physio, dia_semana=day, hora_inicio="08:00", hora_fin="18:00")
service = Servicio.objects.create(nombre="QA Terapia fisio", descripcion="Servicio ficticio", precio_base="450.25", duracion_minutos=60)
reason = MotivoConsulta.objects.create(nombre="QA Dolor")
today = timezone.localdate()
now = timezone.localtime()
# El contrato exige CONFIRMADA y fecha/hora no futura, no una ventana laboral.
# Usar la fecha local pasada evita falsos conflictos al ejecutar de madrugada.
valid_start_dt = (now - timedelta(days=1)).replace(hour=10, minute=0, second=0, microsecond=0)
valid_start_date = valid_start_dt.date()
valid_start_time = valid_start_dt.time().replace(second=0, microsecond=0)

future = today + timedelta(days=14)
past = today - timedelta(days=3)
own = {}
# Cita propia confirmada para inicio válido
own['START_OK'] = Cita.objects.create(paciente=patient, fisioterapeuta=physio, servicio=service, motivo=reason,
    fecha=valid_start_date, hora=valid_start_time, estado='CONFIRMADA', costo_estimado='450.25', observaciones='QA_PRIVATE_CLINICAL_SENTINEL')
# Cita propia futura (inicio inválido por ventana)
own['FUTURE'] = Cita.objects.create(paciente=patient, fisioterapeuta=physio, servicio=service, motivo=reason,
    fecha=future, hora=time(10,0), estado='PROGRAMADA', costo_estimado='450.25')
# Cita propia en proceso con consulta para valoración/tratamiento/progreso/receta/finalización
own['IN_PROGRESS'] = Cita.objects.create(paciente=patient, fisioterapeuta=physio, servicio=service, motivo=reason,
    fecha=today, hora=time(11,0), estado='EN_PROCESO', costo_estimado='450.25', observaciones='QA_PRIVATE_CLINICAL_SENTINEL')
# Cita propia finalizada para historial/bloqueo
own['DONE'] = Cita.objects.create(paciente=patient, fisioterapeuta=physio, servicio=service, motivo=reason,
    fecha=past, hora=time(12,0), estado='FINALIZADA', costo_estimado='450.25', costo_final='450.25')
# Cita propia cancelada
own['CANCELLED'] = Cita.objects.create(paciente=patient, fisioterapeuta=physio, servicio=service, motivo=reason,
    fecha=past, hora=time(9,0), estado='CANCELADA', costo_estimado='450.25')
# Cita ajena (otro fisioterapeuta)
foreign = Cita.objects.create(paciente=other_patient, fisioterapeuta=other_physio, servicio=service, motivo=reason,
    fecha=today, hora=time(13,0), estado='EN_PROCESO', costo_estimado='450.25', observaciones='QA_PRIVATE_OTHER_PATIENT')

stamp = lambda day, hour, minute=0: timezone.make_aware(datetime.combine(day, time(hour, minute)))
consult = Consulta.objects.create(cita=own['IN_PROGRESS'], valoracion_inicial='QA_PRIVATE_CLINICAL_SENTINEL',
    diagnostico='DX QA', fecha_inicio=stamp(today,11), observaciones='QA_PRIVATE_CLINICAL_SENTINEL')
consult_done = Consulta.objects.create(cita=own['DONE'], valoracion_inicial='QA_DONE', diagnostico='DX DONE',
    fecha_inicio=stamp(past,12), fecha_finalizacion=stamp(past,13), observaciones='QA_DONE_NOTE')
foreign_consult = Consulta.objects.create(cita=foreign, valoracion_inicial='QA_PRIVATE_OTHER_PATIENT',
    diagnostico='DX AJENO', fecha_inicio=stamp(today,13), observaciones='QA_PRIVATE_OTHER_PATIENT')

# Consulta propia en proceso pero incompleta para bloqueo de finalización
own['INCOMPLETE'] = Cita.objects.create(paciente=patient, fisioterapeuta=physio, servicio=service, motivo=reason,
    fecha=today, hora=time(15,0), estado='EN_PROCESO', costo_estimado='450.25')
incomplete_consult = Consulta.objects.create(cita=own['INCOMPLETE'], fecha_inicio=stamp(today,15))

treatment = Tratamiento.objects.create(consulta=consult, nombre='QA tratamiento', descripcion='Desc QA', objetivo='Obj QA')
progress = Progreso.objects.create(consulta=consult, movilidad='Inicial', nivel_dolor=3, ejercicios_realizados='Ej QA', avances='Av QA')
recipe = Receta.objects.create(consulta=consult, indicaciones='Indicaciones QA', ejercicios='Ej', frecuencia='Diaria')

Notif = Notificacion
own_note = Notif.objects.create(usuario=physio_p, titulo='QA aviso physio', mensaje='Mensaje QA')
foreign_note = Notif.objects.create(usuario=admin_p, titulo='QA aviso admin', mensaje='No debe verse')

manifest = {
    "physioUsername": "qa.physio",
    "adminUsername": "qa.admin",
    "recepUsername": "qa.recepcion",
    "patientUsername": "qa.patient",
    "patientId": patient.pk,
    "otherPatientId": other_patient.pk,
    "physioId": physio.pk,
    "otherPhysioId": other_physio.pk,
    "serviceId": service.pk,
    "appointments": {k:v.pk for k,v in own.items()},
    "foreignAppointmentId": foreign.pk,
    "consultationId": consult.pk,
    "consultationDoneId": consult_done.pk,
    "incompleteConsultationId": incomplete_consult.pk,
    "foreignConsultationId": foreign_consult.pk,
    "treatmentId": treatment.pk,
    "progressId": progress.pk,
    "recipeId": recipe.pk,
    "ownNotificationId": own_note.pk,
    "foreignNotificationId": foreign_note.pk,
    "treatmentRevision": treatment.fecha_actualizacion.isoformat(),
    "progressRevision": progress.fecha_actualizacion.isoformat(),
    "validStartDate": valid_start_date.isoformat(),
    "validStartTime": valid_start_time.strftime('%H:%M'),
    "futureDate": future.isoformat(),
    "today": today.isoformat(),
    "validPayloads": {
        "assessment": {"valoracion_inicial":"Valoración QA completa","diagnostico":"Diagnóstico QA","informacion_atencion":"Info QA completa","observaciones":"Obs QA"},
        "treatment": {"nombre":"Terapia QA","descripcion":"Descripción QA","objetivo":"Objetivo QA","fecha_inicio": today.isoformat(),"fecha_fin": future.isoformat(),"activo":True},
        "progress": {"movilidad":"Movilidad QA","nivel_dolor":4,"ejercicios_realizados":"Ejercicios QA","avances":"Avances QA","observaciones":"Obs QA","recomendaciones":"Rec QA"},
        "recipe": {"indicaciones":"Indicaciones QA completas","ejercicios":"Caminar suave","repeticiones":"10","frecuencia":"Diaria","duracion":"7 dias","recomendaciones":"Reposo relativo","restricciones":"Sin carga"}
    }
}
(QA_DIR / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
print("PostgreSQL QA aislado verificado y datos ficticios sembrados.")
