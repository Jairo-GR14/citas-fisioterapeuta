"""Oráculo ORM solo lectura para DB QA PostgreSQL del fisioterapeuta."""
import hashlib, json, os, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[3]))
sys.path.insert(0, str(Path(__file__).resolve().parent))
os.environ["DJANGO_SETTINGS_MODULE"] = "qa_settings"
import django
django.setup()
from django.apps import apps
from django.db import connection
from django.conf import settings

db = settings.DATABASES["default"]
assert db["ENGINE"] == "django.db.backends.postgresql"
assert db["NAME"].startswith("fisio_citas_qa_") and db["NAME"] != "fisio_citas"
assert str(db["PORT"]) != "55434"
with connection.cursor() as cursor:
    cursor.execute("SELECT current_database(), current_user")
    current_db, current_user = cursor.fetchone()
    assert current_db == db["NAME"]
    assert current_user == db["USER"]
    cursor.execute("SET TRANSACTION READ ONLY")
labels = ["auth.User","usuarios.PerfilUsuario","pacientes.Paciente","fisioterapeutas.Fisioterapeuta",
          "fisioterapeutas.HorarioDisponible","precios.Servicio","citas.Cita","citas.MotivoConsulta",
          "consultas.Consulta","tratamientos.Tratamiento","progreso.Progreso","recetas.Receta",
          "calificaciones.Calificacion","notificaciones.Notificacion"]
result = {"_db":{"name":current_db,"user":current_user}}
for label in labels:
    rows = list(apps.get_model(label).objects.order_by("pk").values())
    raw = json.dumps(rows, sort_keys=True, default=str).encode()
    result[label] = {"count":len(rows),"sha256":hashlib.sha256(raw).hexdigest()}
print(json.dumps(result,sort_keys=True))
