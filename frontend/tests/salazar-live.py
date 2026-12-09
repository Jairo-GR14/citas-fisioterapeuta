"""From repo root: .\\.venv\\Scripts\\python.exe -B frontend/tests/salazar-live.py

Runs the actual JS application services against Django's real WSGI application.
Never starts manage.py, opens .env, loads a dump, or connects to the project DB.
"""
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread
from wsgiref.simple_server import make_server, WSGIRequestHandler

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT))


def seed():
    from datetime import timedelta
    from django.contrib.auth import get_user_model
    from django.utils import timezone
    from citas.models import Cita, MotivoConsulta
    from fisioterapeutas.models import Fisioterapeuta, HorarioDisponible
    from pacientes.models import Paciente
    from precios.models import Servicio
    from usuarios.models import PerfilUsuario

    password = secrets.token_urlsafe(24)

    def profile(username, role):
        account = get_user_model().objects.create_user(
            username, email=username + "@example.invalid", password=password,
            first_name=username, last_name="Ficticio",
        )
        return PerfilUsuario.objects.create(usuario=account, rol=role)

    profile("qa-admin", "ADMINISTRADOR")
    profile("qa-recepcion", "RECEPCIONISTA")
    p = Paciente.objects.create(usuario=profile("qa-paciente", "PACIENTE"))
    other = Paciente.objects.create(usuario=profile("qa-otro", "PACIENTE"))
    f = Fisioterapeuta.objects.create(usuario=profile("qa-fisio", "FISIOTERAPEUTA"), cedula_profesional="QA-SALAZAR-CED")
    day = timezone.localdate() + timedelta(days=8)
    HorarioDisponible.objects.create(fisioterapeuta=f, dia_semana=day.isoweekday(),
                                    hora_inicio="09:00", hora_fin="13:00", activo=True)
    service = Servicio.objects.create(nombre="Servicio QA", precio_base="350.25", duracion_minutos=45)
    reason = MotivoConsulta.objects.create(nombre="Motivo QA")
    booking = Cita.objects.create(
        paciente=p, fisioterapeuta=f, servicio=service, motivo=reason, fecha=day, hora="10:00",
        costo_estimado=service.precio_base, duracion_minutos=45, estado="PROGRAMADA",
    )
    return dict(password=password, fecha=day.isoformat(), weekday=day.isoweekday(),
                patientId=str(p.pk), otherId=str(other.pk), physiotherapistId=str(f.pk),
                serviceId=str(service.pk), motivo=str(reason.pk), bookingId=str(booking.pk))


class QuietHandler(WSGIRequestHandler):
    def log_message(self, *args):
        pass  # No URLs, cookies, bodies or headers in test output.


def main():
    from django.conf import settings
    from django.core.management import call_command
    from django.core.wsgi import get_wsgi_application
    from django.db import connections
    from config import settings as base

    with TemporaryDirectory(prefix="fisio-qa-js-") as tmp:
        db = Path(tmp) / "qa.sqlite3"
        config = {k: v for k, v in vars(base).items() if k.isupper()}
        config.update(DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": db}},
                      PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
                      SECRET_KEY=secrets.token_urlsafe(50), DEBUG=False, ALLOWED_HOSTS=["127.0.0.1"])
        settings.configure(**config)
        app = get_wsgi_application()
        if connections["default"].settings_dict["NAME"] != db or db.exists():
            raise RuntimeError("Expected a new, isolated QA database")
        try:
            call_command("migrate", interactive=False, verbosity=0)
            fixture = seed()
            with make_server("127.0.0.1", 0, app, handler_class=QuietHandler) as httpd:
                thread = Thread(target=httpd.serve_forever, daemon=True)
                thread.start()
                try:
                    env = dict(os.environ, SALAZAR_QA_ORIGIN=f"http://127.0.0.1:{httpd.server_port}",
                               SALAZAR_QA_FIXTURE=json.dumps(fixture))
                    return subprocess.run(["node", "--test", str(HERE / "salazar-live.mjs")],
                                          cwd=HERE.parent, env=env, timeout=90, check=False).returncode
                finally:
                    httpd.shutdown()
                    thread.join()
        finally:
            connections.close_all()


if __name__ == "__main__":
    sys.exit(main())
