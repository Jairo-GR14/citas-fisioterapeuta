"""Settings QA por allowlist: no hereda servicios, claves o DB del entorno habitual."""
import copy
import os
from pathlib import Path
from config import settings as base

for _name in ("INSTALLED_APPS", "MIDDLEWARE", "ROOT_URLCONF", "TEMPLATES",
              "WSGI_APPLICATION", "AUTH_PASSWORD_VALIDATORS", "LANGUAGE_CODE",
              "TIME_ZONE", "USE_I18N", "USE_TZ", "STATIC_URL",
              "LOGIN_URL", "LOGIN_REDIRECT_URL", "LOGOUT_REDIRECT_URL"):
    globals()[_name] = copy.deepcopy(getattr(base, _name))
BASE_DIR = base.BASE_DIR
QA_DIR = Path(os.environ["QA_REC_RUN_DIR"]).resolve()
APPROVED_ROOT = (Path(os.environ["LOCALAPPDATA"]) / "Temp" / "opencode").resolve()
if APPROVED_ROOT not in QA_DIR.parents or not any(p.name.startswith("fisio-recepcionista-e2e-") for p in QA_DIR.parents):
    raise RuntimeError("Directorio QA no autorizado")
if (QA_DIR / "QA_ONLY").read_text() != "FISIO_RECEPCIONISTA_E2E":
    raise RuntimeError("Marcador QA ausente")
SECRET_KEY = os.environ["QA_REC_DJANGO_KEY"]
DEBUG = True
ALLOWED_HOSTS = ["127.0.0.1", "localhost", "testserver"]
DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": QA_DIR / "qa-recepcionista.sqlite3"}}
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
MAILERS = {"default": {"BACKEND": "django.core.mail.backends.locmem.EmailBackend"}}
STORAGES = {"default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
            "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}
MEDIA_ROOT = QA_DIR / "private" / "media"
STATIC_ROOT = QA_DIR / "private" / "static"
SESSION_ENGINE = "django.contrib.sessions.backends.db"
AUTHENTICATION_BACKENDS = ["django.contrib.auth.backends.ModelBackend"]
CSRF_TRUSTED_ORIGINS = ["http://127.0.0.1:5188"]
SESSION_COOKIE_NAME = "qa_recepcionista_session"
CSRF_COOKIE_NAME = "csrftoken"
LOGGING = {"version": 1, "disable_existing_loggers": True,
           "handlers": {"null": {"class": "logging.NullHandler"}},
           "root": {"handlers": ["null"], "level": "CRITICAL"}}
SECURE_SSL_REDIRECT = False
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False
