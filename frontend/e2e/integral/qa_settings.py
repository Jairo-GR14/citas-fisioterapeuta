"""Settings QA por allowlist: PostgreSQL QA exclusivo, sin heredar DB/servicios/secretos habituales."""
import copy, os
from pathlib import Path
from config import settings as base

for _name in ("INSTALLED_APPS", "MIDDLEWARE", "ROOT_URLCONF", "TEMPLATES",
              "WSGI_APPLICATION", "AUTH_PASSWORD_VALIDATORS", "LANGUAGE_CODE",
              "TIME_ZONE", "USE_I18N", "USE_TZ", "STATIC_URL",
              "LOGIN_URL", "LOGIN_REDIRECT_URL", "LOGOUT_REDIRECT_URL"):
    globals()[_name] = copy.deepcopy(getattr(base, _name))
BASE_DIR = base.BASE_DIR
QA_DIR = Path(os.environ["QA_INT_RUN_DIR"]).resolve()
APPROVED_ROOT = (Path(os.environ["LOCALAPPDATA"]) / "Temp" / "opencode").resolve()
if APPROVED_ROOT not in QA_DIR.parents or not any(p.name.startswith("fisio-integral-e2e-") for p in QA_DIR.parents):
    raise RuntimeError("Directorio QA no autorizado")
if (QA_DIR / "QA_ONLY").read_text() != "FISIO_INTEGRAL_E2E":
    raise RuntimeError("Marcador QA ausente")
SECRET_KEY = os.environ["QA_INT_DJANGO_KEY"]
DEBUG = True
ALLOWED_HOSTS = ["127.0.0.1", "localhost", "testserver"]
QA_DB_NAME = os.environ["QA_INT_DB_NAME"]
QA_DB_USER = os.environ["QA_INT_DB_USER"]
QA_DB_PASSWORD = os.environ["QA_INT_DB_PASSWORD"]
QA_DB_HOST = os.environ.get("QA_INT_DB_HOST", "127.0.0.1")
QA_DB_PORT = os.environ.get("QA_INT_DB_PORT", "55436")
QA_DB_CONTAINER = os.environ.get("QA_INT_DB_CONTAINER", "jgr-fisio-postgres-qa-integral")
# Guardia dura: jamás tocar la base de desarrollo/producción local.
if (QA_DB_NAME,QA_DB_USER,QA_DB_HOST,str(QA_DB_PORT),QA_DB_CONTAINER) != (
        "fisio_citas_qa_integral","fisio_qa_integral","127.0.0.1","55436","jgr-fisio-postgres-qa-integral"):
    raise RuntimeError("Conexión PostgreSQL QA fuera de la lista autorizada")
DATABASES = {"default": {
    "ENGINE": "django.db.backends.postgresql",
    "NAME": QA_DB_NAME,
    "USER": QA_DB_USER,
    "PASSWORD": QA_DB_PASSWORD,
    "HOST": QA_DB_HOST,
    "PORT": QA_DB_PORT,
    "CONN_MAX_AGE": 0,
    "OPTIONS": {"connect_timeout": 5},
}}
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
MAILERS = {"default": {"BACKEND": "django.core.mail.backends.locmem.EmailBackend"}}
STORAGES = {"default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
            "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}
MEDIA_ROOT = QA_DIR / "private" / "media"
STATIC_ROOT = QA_DIR / "private" / "static"
SESSION_ENGINE = "django.contrib.sessions.backends.db"
AUTHENTICATION_BACKENDS = ["django.contrib.auth.backends.ModelBackend"]
CSRF_TRUSTED_ORIGINS = ["http://127.0.0.1:" + os.environ.get("QA_INT_FRONTEND_PORT", "5189")]
SESSION_COOKIE_NAME = "qa_integral_session"
CSRF_COOKIE_NAME = "csrftoken"
LOGGING = {"version": 1, "disable_existing_loggers": True,
           "handlers": {"null": {"class": "logging.NullHandler"}},
           "root": {"handlers": ["null"], "level": "CRITICAL"}}
SECURE_SSL_REDIRECT = False
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False
