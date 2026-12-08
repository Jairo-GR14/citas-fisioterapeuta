"""Set a temporary password only in the disposable patient QA SQLite database."""
import os
import sys
from pathlib import Path

repo = Path.cwd().resolve(strict=True)
qa = Path(os.environ["QA_PACIENTE_QA_HOME"]).resolve(strict=True)
anchor = (Path(os.environ["LOCALAPPDATA"]) / "Temp" / "opencode").resolve(strict=True)
if qa.parent != anchor or not qa.name.startswith("FisioCitas_QA_Paciente_Playwright_"):
    raise SystemExit("QA directory outside the approved temporary boundary.")
db = (qa / "paciente-qa.sqlite3").resolve(strict=True)
if db.is_relative_to(repo) or db.name != "paciente-qa.sqlite3":
    raise SystemExit("Refusing a database inside the repository.")
password = os.environ.get("QA_PACIENTE_PASSWORD", "")
if len(password) < 12:
    raise SystemExit("Use a temporary password with at least 12 characters.")
sys.path.insert(0, str(repo))
os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"
from django.conf import settings
settings.DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": str(db)}}
if settings.DATABASE_ROUTERS:
    raise SystemExit("Unexpected database router; refusing password change.")
import django
django.setup()
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import connections
connection = connections["default"]
with connection.cursor() as cursor:
    cursor.execute("PRAGMA database_list")
    opened = cursor.fetchall()
    if len(opened) != 1 or Path(opened[0][2]).resolve(strict=True) != db:
        raise SystemExit("Unexpected SQLite database; refusing password change.")
    cursor.execute("PRAGMA foreign_keys = ON")
user = get_user_model().objects.get(username="qa.paciente")
validate_password(password, user=user)
user.set_password(password)
user.save(update_fields=["password"])
print("Contraseña temporal configurada únicamente para qa.paciente en SQLite QA aislada.")
connection.close()
