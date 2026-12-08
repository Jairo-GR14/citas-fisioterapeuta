"""Local deployment rehearsal only; never expose this HTTP profile publicly."""
from .settings import *  # noqa: F403
from django.core.exceptions import ImproperlyConfigured
import os

DEBUG = False
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "")
if len(SECRET_KEY) < 50 or SECRET_KEY == "dev-only-unsafe-key-not-for-production":
    raise ImproperlyConfigured("Se requiere una clave independiente de al menos 50 caracteres.")
ALLOWED_HOSTS = ["127.0.0.1", "localhost"]

if (os.environ.get("FISIO_DB_ENGINE", "").lower() != "postgres"
        or os.environ.get("FISIO_DB_NAME") != "fisio_citas_deploy_local"
        or os.environ.get("FISIO_DB_USER") != "fisio_deploy_local"
        or os.environ.get("FISIO_DB_HOST") != "postgres"
        or os.environ.get("FISIO_DB_PORT") != "5432"
        or not os.environ.get("FISIO_DB_PASSWORD")):
    raise ImproperlyConfigured("El despliegue local requiere su PostgreSQL independiente.")
if DATABASES["default"]["ENGINE"] != "django.db.backends.postgresql":  # noqa: F405
    raise ImproperlyConfigured("No se permite SQLite en este perfil.")

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"  # noqa: F405
# Solo HTTP en loopback. Para produccion publica se requiere otro perfil TLS.
SECURE_SSL_REDIRECT = False
SECURE_HSTS_SECONDS = 0
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_NAME = "fisio_deploy_session"
CSRF_COOKIE_NAME = "csrftoken"
CSRF_TRUSTED_ORIGINS = []
# Captura local sin SMTP ni acceso HTTP a los correos. No apto para producción.
FISIO_RESET_ORIGIN = "http://127.0.0.1:8088"
MAILERS = {"default": {
    "BACKEND": "django.core.mail.backends.filebased.EmailBackend",
    "OPTIONS": {"file_path": "/app/local-mail"},
}}
