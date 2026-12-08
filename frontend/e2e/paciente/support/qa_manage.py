"""Django launcher for the disposable, isolated Fisio-Citas patient QA database."""

import os
from pathlib import Path
import runpy
import stat
import sys


def require(condition, error):
    if not condition:
        raise SystemExit(error)


sys.dont_write_bytecode = True
args = tuple(sys.argv[1:])
allowed = {
    ("db-path",),
    ("db-confirm",),
    ("fixture-inventory",),
    ("fixture-seed",),
    ("fixture-verify",),
    ("citas-control",),
    ("clinica-control",),
    ("complementos-control",),
    ("backend-suite",),
    ("check",),
    ("makemigrations", "--check", "--dry-run"),
    ("showmigrations", "--plan"),
    ("migrate", "--noinput"),
    ("migrate", "--check"),
    ("runserver", "127.0.0.1:8018", "--noreload"),
}
allowed.update(("changepassword", name) for name in
               ("qa.paciente", "qa.paciente.otro", "qa.fisio", "qa.admin"))
require(args in allowed, "Unknown or disallowed patient QA command.")

repo = Path.cwd().resolve(strict=True)
manage = repo / "manage.py"
require(manage.is_file() and (repo / "config" / "settings.py").is_file(),
        "Run this launcher from the Fisio-Citas repo root.")
require(Path(sys.prefix).resolve() in {(repo / "venv").resolve(), (repo / ".venv").resolve()}
        and sys.prefix != sys.base_prefix, "Use the project venv Python.")
anchor = (Path(os.environ["LOCALAPPDATA"]) / "Temp" / "opencode").absolute()
qa = Path(__file__).absolute().parent
require(qa.parent == anchor and qa.name.startswith("FisioCitas_QA_Paciente_")
        and qa.resolve(strict=True) == qa and not qa.is_relative_to(repo),
        "Refusing QA folder outside the expected temporary boundary.")
for directory in [qa, *qa.parents]:
    require(not (getattr(directory.lstat(), "st_file_attributes", 0)
                 & stat.FILE_ATTRIBUTE_REPARSE_POINT), "QA directory is redirected.")

db = qa / "paciente-qa.sqlite3"
original = repo / "db.sqlite3"
require(db != original and not db.is_relative_to(repo), "Refusing the repo database.")
for item in (db, *(qa / (db.name + ext) for ext in ("-journal", "-wal", "-shm"))):
    try:
        info = item.lstat()
    except FileNotFoundError:
        continue
    require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1
            and not (getattr(info, "st_file_attributes", 0)
                     & stat.FILE_ATTRIBUTE_REPARSE_POINT),
            "Unexpected file type or link in QA database path.")
if db.exists() and original.exists():
    require(not db.samefile(original), "QA database is the same file as db.sqlite3.")

sys.path.insert(0, str(repo))
os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"
from django.conf import settings

if args == ("backend-suite",):
    settings.DATABASES = {"default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": ":memory:",
        "TEST": {"NAME": ":memory:"},
    }}
    settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
    settings.MEDIA_ROOT = str(qa / "test-media")
    require(not settings.DATABASE_ROUTERS, "Unexpected database router; abort test suite.")
    from django.db import connections as test_connections

    test = test_connections["default"]
    require(tuple(test_connections) == ("default",) and test.vendor == "sqlite"
            and test.settings_dict["NAME"] == ":memory:"
            and test.settings_dict["TEST"]["NAME"] == ":memory:"
            and test.connection is None, "Unsafe test database; abort.")
    print("Django test: SQLite :memory:, sin acceso a las bases persistentes.", flush=True)
    sys.argv = [str(manage), "test", "--noinput", "--verbosity", "1"]
    runpy.run_path(str(manage), run_name="__main__")
    sys.exit(0)

settings.DATABASES = {"default": {
    "ENGINE": "django.db.backends.sqlite3",
    "NAME": str(db),
}}
require(not settings.DATABASE_ROUTERS, "Unexpected database router; abort.")

from django.db import connections

connection = connections["default"]
require(tuple(connections) == ("default",)
        and connection.vendor == "sqlite"
        and Path(connection.settings_dict["NAME"]) == db
        and connection.connection is None, "Unexpected Django database binding.")
print("Motor efectivo:", connection.settings_dict["ENGINE"], flush=True)
print("Ruta efectiva y validada fuera del repositorio:", db, flush=True)
print("Archivo SQLite QA existente:", db.is_file(), flush=True)

if args == ("db-path",):
    sys.exit(0)
if args == ("db-confirm",):
    import django

    django.setup()
    with connection.cursor() as cursor:
        cursor.execute("PRAGMA database_list")
        databases = cursor.fetchall()
        require(len(databases) == 1 and databases[0][1] == "main"
                and Path(databases[0][2]).resolve(strict=True) == db,
                "SQLite opened an unexpected database.")
        print("SQLite confirma la misma ruta efectiva, sin BD adjuntas.", flush=True)
    connection.close()
    sys.exit(0)

if args == ("fixture-inventory",):
    require(db.is_file(), "Migrate the QA database before checking the fixtures.")
    import django
    from django.apps import apps
    from django.contrib.auth import get_user_model

    django.setup()
    labels = (
        "usuarios.PerfilUsuario", "pacientes.Paciente",
        "fisioterapeutas.Fisioterapeuta", "fisioterapeutas.HorarioDisponible",
        "precios.Servicio", "citas.MotivoConsulta", "citas.Cita",
        "consultas.Consulta", "tratamientos.Tratamiento", "progreso.Progreso",
        "recetas.Receta", "notificaciones.Notificacion", "calificaciones.Calificacion",
    )
    models = (get_user_model(), *(apps.get_model(label) for label in labels))
    try:
        with connection.cursor() as cursor:
            cursor.execute("PRAGMA query_only = ON")
        for model in models:
            print(f"{model._meta.label}: {model._base_manager.using('default').count()}")
    finally:
        connection.close()
    sys.exit(0)

if args[0] in {"fixture-seed", "fixture-verify"}:
    require(db.is_file(), "Migrate the QA database before preparing fixtures.")
    with_args = args[0]
    sys.argv = [str(qa / "qa_fixtures.py"), with_args]
    runpy.run_path(sys.argv[0], run_name="__main__", init_globals={
        "QA_DATABASE": db,
    })
    sys.exit(0)

if args == ("citas-control",):
    require(db.is_file(), "Refusing a missing QA database.")
    import json
    from datetime import date, time
    import django

    django.setup()
    from citas.models import Cita
    with connection.cursor() as cursor:
        cursor.execute("PRAGMA database_list")
        banks = cursor.fetchall()
        require(len(banks) == 1 and Path(banks[0][2]).resolve(strict=True) == db,
                "SQLite bound a different database.")
        cursor.execute("PRAGMA query_only = ON")
    def snapshot(qs):
        return [{"id": str(row.pk), "patient": str(row.paciente_id),
                 "professional": str(row.fisioterapeuta_id), "service": str(row.servicio_id),
                 "date": row.fecha.isoformat(), "time": row.hora.strftime("%H:%M"),
                 "status": row.estado, "estimated": str(row.costo_estimado),
                 "length": row.duracion_minutos, "canceledReason": row.motivo_cancelacion,
                 "updated": row.fecha_actualizacion.isoformat()} for row in qs.order_by("pk")]
    known = Cita.objects.filter(pk__in=[1, 4, 5, 8], paciente__usuario__usuario__username__in=[
        "qa.paciente", "qa.paciente.otro",
    ])
    candidates = Cita.objects.filter(paciente__usuario__usuario__username="qa.paciente",
                                    fecha=date(2026, 12, 21), hora=time(14))
    print("QA_CITAS_CONTROL " + json.dumps({"known": snapshot(known), "slot": snapshot(candidates)}))
    connection.close()
    sys.exit(0)

if args == ("clinica-control",):
    require(db.is_file(), "Refusing a missing QA database.")
    import hashlib
    import json
    import django

    django.setup()
    from django.core.serializers.json import DjangoJSONEncoder
    from consultas.models import Consulta
    from progreso.models import Progreso
    from recetas.models import Receta
    from tratamientos.models import Tratamiento
    with connection.cursor() as cursor:
        cursor.execute("PRAGMA database_list")
        banks = cursor.fetchall()
        require(len(banks) == 1 and Path(banks[0][2]).resolve(strict=True) == db,
                "SQLite bound a different database.")
        cursor.execute("PRAGMA query_only = ON")
        cursor.execute("PRAGMA integrity_check")
        integrity = cursor.fetchall() == [("ok",)]
        cursor.execute("PRAGMA foreign_key_check")
        fks = not cursor.fetchall()

    owners = ("qa.paciente", "qa.paciente.otro")
    consultations = Consulta.objects.filter(cita__paciente__usuario__usuario__username__in=owners)
    relations = list(consultations.order_by("pk").values_list("id", "cita_id", "cita__paciente_id"))
    tables = {"consultas": list(consultations.order_by("pk").values())}
    for model in (Tratamiento, Progreso, Receta):
        tables[model._meta.model_name] = list(model.objects.filter(consulta__in=consultations)
                                            .order_by("pk").values())
    fingerprint = hashlib.sha256(json.dumps({"tables": tables, "links": relations},
                                 cls=DjangoJSONEncoder, sort_keys=True).encode("utf8")).hexdigest()
    proof = {"integrity": integrity, "foreignKeys": fks, "sha256": fingerprint,
             "counts": {key: len(rows) for key, rows in tables.items()}, "links": relations,
             "privateConsultation": consultations.filter(pk=1, cita__paciente_id=1,
                                                        observaciones="QA_PRIV_CONS_A-ELEGIBLE").exists(),
             "privateProgress": Progreso.objects.filter(pk=1, consulta__in=consultations, consulta_id=1,
                                                        observaciones="QA_PRIV_PROG_A-ELEGIBLE").exists()}
    print("QA_CLINICA_CONTROL " + json.dumps(proof))
    connection.close()
    sys.exit(0)

if args == ("complementos-control",):
    require(db.is_file(), "Refusing a missing QA database.")
    import hashlib
    import json
    import django

    django.setup()
    from citas.models import Cita
    from notificaciones.models import Notificacion
    with connection.cursor() as cursor:
        cursor.execute("PRAGMA database_list")
        banks = cursor.fetchall()
        require(len(banks) == 1 and Path(banks[0][2]).resolve(strict=True) == db,
                "SQLite bound a different database.")
        cursor.execute("PRAGMA query_only = ON")
    users = {"A": "qa.paciente", "B": "qa.paciente.otro"}
    notices = {}
    for key, username in users.items():
        notices[key] = [{"id": str(row.pk), "read": row.leida,
                         "at": row.fecha_lectura.isoformat() if row.fecha_lectura else None}
                        for row in Notificacion.objects.filter(usuario__usuario__username=username).order_by("pk")]
    rows = Cita.objects.filter(pk__in=[1, 2, 3, 6],
                              paciente__usuario__usuario__username__in=users.values())
    ratings = {}
    for row in rows.select_related("calificacion", "paciente__usuario__usuario").order_by("pk"):
        rate = getattr(row, "calificacion", None)
        ratings[str(row.pk)] = {"state": row.estado,
                                "owner": "A" if row.paciente.usuario.usuario.username == users["A"] else "B",
                                "rating": None if rate is None else {
                                    "id": str(rate.pk), "score": rate.puntuacion,
                                    "commentSha256": hashlib.sha256(rate.comentario.encode("utf8")).hexdigest(),
                                    "created": rate.fecha_creacion.isoformat(),
                                    "updated": rate.fecha_actualizacion.isoformat(),
                                }}
    print("QA_COMPLEMENTOS_CONTROL " + json.dumps({"notices": notices, "bookings": ratings}))
    connection.close()
    sys.exit(0)

if args[0] == "changepassword":
    require(db.is_file() and sys.stdin.isatty() and sys.stderr.isatty(),
            "Open a local interactive terminal; do not pipe or redirect credentials.")

if args[0] == "runserver":
    require(db.is_file(), "Refusing to start without the established QA database.")

sys.argv = [str(manage), *args]
runpy.run_path(str(manage), run_name="__main__")
