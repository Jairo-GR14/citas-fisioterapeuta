"""Oráculo ORM solo lectura de datos de negocio: publica hashes, nunca campos clínicos."""
import hashlib
import json
import os
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[3]))
os.environ["DJANGO_SETTINGS_MODULE"] = "qa_settings"
import django
django.setup()
from django.apps import apps
from django.db import connection
from django.conf import settings

assert Path(settings.DATABASES["default"]["NAME"]).resolve() == Path(os.environ["QA_REC_RUN_DIR"]).resolve() / "qa-recepcionista.sqlite3"
with connection.cursor() as cursor:
    cursor.execute("PRAGMA database_list")
    assert Path(cursor.fetchone()[2]).resolve() == Path(settings.DATABASES["default"]["NAME"]).resolve()
    cursor.execute("PRAGMA query_only=ON")
labels = ["auth.User","usuarios.PerfilUsuario","pacientes.Paciente","fisioterapeutas.Fisioterapeuta",
          "fisioterapeutas.HorarioDisponible","precios.Servicio","citas.Cita","citas.MotivoConsulta",
          "consultas.Consulta","tratamientos.Tratamiento","progreso.Progreso","recetas.Receta",
          "calificaciones.Calificacion","notificaciones.Notificacion"]
result = {}
for label in labels:
    rows = list(apps.get_model(label).objects.order_by("pk").values())
    raw = json.dumps(rows, sort_keys=True, default=str).encode()
    result[label] = {"count":len(rows),"sha256":hashlib.sha256(raw).hexdigest()}
print(json.dumps(result,sort_keys=True))
