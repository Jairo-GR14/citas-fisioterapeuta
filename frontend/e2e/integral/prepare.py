"""Prepara PostgreSQL QA exclusivo, verifica aislamiento y siembra datos ficticios para el flujo integral."""
import json, os, sys, subprocess
import time as clock
from pathlib import Path
from datetime import timedelta, datetime, time

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(Path(__file__).resolve().parent))
os.environ["DJANGO_SETTINGS_MODULE"] = "qa_settings"
import django
django.setup()
from django.conf import settings
from django.db import connection, OperationalError
from django.core.management import call_command

QA_DIR = Path(os.environ["QA_INT_RUN_DIR"]).resolve()
MARKER = QA_DIR / "QA_ONLY"
assert QA_DIR.exists() and MARKER.read_text() == "FISIO_INTEGRAL_E2E"
db = settings.DATABASES["default"]
name, user, host, port = db["NAME"], db["USER"], db["HOST"], str(db["PORT"])
container = os.environ.get("QA_INT_DB_CONTAINER", "jgr-fisio-postgres-qa-integral")
volume = os.environ.get("QA_INT_DB_VOLUME", "jgr-fisio-postgres-qa-integral-data")
# Validación estricta antes de tocar cualquier conexión.
if (db["ENGINE"], name, user, host, port, container, volume) != (
    "django.db.backends.postgresql", "fisio_citas_qa_integral", "fisio_qa_integral", "127.0.0.1", "55436",
    "jgr-fisio-postgres-qa-integral", "jgr-fisio-postgres-qa-integral-data"):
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

# Comprueba todos los contenedores, incluso detenidos, antes de crear o reutilizar el volumen.
for cid in run(["docker", "ps", "-aq"]).stdout.splitlines():
    obj=json.loads(run(["docker", "inspect", cid]).stdout)[0]
    if obj.get("Name", "").lstrip("/") != container:
        if any(m.get("Name") == volume or Path(m.get("Source", "")).name == volume for m in obj.get("Mounts", [])):
            raise RuntimeError("Volumen integral compartido con otro contenedor")

# Contenedor dedicado QA: se crea solo si no existe. Nunca toca contenedor dev.
inspect = subprocess.run(["docker", "inspect", container], capture_output=True, text=True)
if inspect.returncode != 0:
    if "no such" not in inspect.stderr.lower():
        raise RuntimeError("No se pudo verificar contenedor integral")
    if subprocess.run(["docker","volume","inspect",volume],capture_output=True).returncode == 0:
        raise RuntimeError("Volumen integral huerfano; no se reutiliza automaticamente")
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

    if not meta.get("State", {}).get("Running"):
        run(["docker", "start", container])

# Esperar TCP real y conexión autenticada desde Django, no el socket temporal de initdb.
# Sin migraciones ni escrituras hasta comprobar la identidad de la base.
deadline = clock.monotonic() + 45
while True:
    probe = subprocess.run(["docker", "exec", container, "pg_isready", "-h", "127.0.0.1", "-p", "5432", "-U", user, "-d", name], capture_output=True, text=True, timeout=10)
    if probe.returncode == 0:
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT current_database(), current_user, inet_server_addr()::text, inet_server_port()::text")
                current_db, current_user, current_addr, current_port = cursor.fetchone()
                cursor.execute("SELECT 1")
            break
        except OperationalError:
            connection.close()
    if clock.monotonic() >= deadline:
        raise RuntimeError("PostgreSQL integral no aceptó conexión Django dentro del plazo QA")
    clock.sleep(1)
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

password = os.environ["QA_INT_PASSWORD"]
def account(username, role, first, last, email=None, superuser=False):
    u = User.objects.create_user(username=username, password=password, first_name=first,
                                 last_name=last, email=email or f"{username}@example.invalid",
                                 is_superuser=superuser, is_staff=superuser)
    p, _ = PerfilUsuario.objects.get_or_create(usuario=u, defaults={"rol": role, "telefono": "5550109999"})
    return u, p

admin_u, admin_p = account("qa.admin", "ADMINISTRADOR", "AdminQA", "Integral")
recep_u, recep_p = account("qa.recepcion", "RECEPCIONISTA", "RecepQA", "Integral")
patient_u, patient_p = account("qa.patient", "PACIENTE", "PacienteQA", "Integral")
other_u, other_p = account("qa.patient.other", "PACIENTE", "AjenoQA", "Integral")
patient, _ = Paciente.objects.get_or_create(usuario=patient_p)
other, _ = Paciente.objects.get_or_create(usuario=other_p)
reason = MotivoConsulta.objects.create(nombre="QA Integral motivo")
assert not Cita.objects.exists() and not Consulta.objects.exists()
assert not Fisioterapeuta.objects.exists() and not Servicio.objects.exists()
from django.utils import timezone
future = timezone.localdate() + timedelta(days=1)
(QA_DIR / "manifest.json").write_text(json.dumps({"patientId":str(patient.pk), "otherPatientId":str(other.pk), "reasonId":str(reason.pk), "date":future.isoformat(), "weekday":future.isoweekday()}),encoding="utf-8")
