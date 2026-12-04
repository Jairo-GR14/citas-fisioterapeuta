"""Arranque de un solo clic en Windows (Python requerido, internet la primera instalación)."""
from pathlib import Path
import os
import subprocess
import sys
import secrets
import shutil
import webbrowser
import time

ROOT = Path(__file__).resolve().parents[1]
ENV = ROOT / '.env'
VENV_PY = ROOT / '.venv' / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')

def execute(args, *, env=None, check=True, quiet=False):
    p = subprocess.run([str(a) for a in args],cwd=ROOT,env=env,
        stdout=subprocess.DEVNULL if quiet else None,
        stderr=subprocess.DEVNULL if quiet else None)
    if check and p.returncode != 0: raise RuntimeError(f'El comando falló ({p.returncode}): {args[0]}')
    return p.returncode == 0

def make_venv():
    if not VENV_PY.exists():
        print('Creando entorno virtual independiente en .venv ...',flush=True)
        execute([sys.executable,'-m','venv',ROOT/'.venv'])
    if not (ROOT/'.venv'/'.jgr_deps_ok').exists():
        print('Instalando las dependencias de Django...',flush=True)
        execute([VENV_PY,'-m','pip','install','--disable-pip-version-check','-r','requirements.txt'])
        (ROOT/'.venv'/'.jgr_deps_ok').write_text('ok',encoding='ascii')

def dotenv():
    data={}
    if ENV.exists():
        for line in ENV.read_text(encoding='utf8').splitlines():
            line=line.strip()
            if not line or line.startswith('#') or '=' not in line: continue
            k,v=line.split('=',1)
            data[k.strip()]=v.strip()
    return data

def save_env(d):
    ENV.write_text('\n'.join(f'{k}={v}' for k,v in d.items())+'\n',encoding='utf8')
    try: ENV.chmod(0o600)
    except OSError: pass

def can_docker():
    if not shutil.which('docker'): return False
    try: return execute(['docker','info','--format','{{.ServerVersion}}'],check=False,quiet=True)
    except Exception: return False

def ensure_env():
    d=dotenv()
    if not d:
        postgres=can_docker()
        d={
            'DJANGO_SECRET_KEY': secrets.token_urlsafe(50),
            'DJANGO_DEBUG':'1',
            'FISIO_DB_ENGINE':'postgres' if postgres else 'sqlite',
            'FISIO_DB_NAME':'fisio_citas',
            'FISIO_DB_USER':'fisio_dev',
            'FISIO_DB_PASSWORD':secrets.token_urlsafe(32),
            'FISIO_DB_HOST':'127.0.0.1',
            'FISIO_DB_PORT':'55434',
        }
        save_env(d)
        print('Archivo .env local generado (sin publicar claves).',flush=True)
    else:
        missing=False
        for k,n in [('DJANGO_SECRET_KEY',50),('FISIO_DB_PASSWORD',32)]:
            if not d.get(k):
                d[k]=secrets.token_urlsafe(n); missing=True
        if missing: save_env(d)
    return d

def main():
    os.chdir(ROOT)
    print('=== JGR APP — Fisio-Citas ===',flush=True)
    print('Carpeta:',ROOT,flush=True)
    d=ensure_env()
    make_venv()
    env=os.environ.copy();env.update(d)
    mode=d.get('FISIO_DB_ENGINE','sqlite').lower()
    if mode=='postgres':
        if not can_docker():
            print('ERROR: este proyecto usa PostgreSQL; inicia Docker Desktop y ejecuta de nuevo.',flush=True)
            print('La selección se mantiene para no perder ni cambiar datos por accidente.',flush=True)
            return 1
        print('Arrancando PostgreSQL exclusivo de JGR APP...',flush=True)
        execute(['docker','compose','up','-d','--wait','postgres'],env=env)
    else:
        print('Base de datos local SQLite (Docker no estaba disponible en la primera ejecución).',flush=True)
    print('Aplicando migraciones sin borrar los registros existentes...',flush=True)
    execute([VENV_PY,'manage.py','migrate','--noinput'],env=env)
    execute([VENV_PY,'manage.py','check'],env=env)
    execute([VENV_PY,'scripts/crear_admin_local.py'],env=env)
    print('\nURL: http://127.0.0.1:8000/',flush=True)
    print('Usuario: admin. Contraseña: revisar .local/credenciales_admin.txt',flush=True)
    print('Detener: Ctrl+C en esta ventana.\n',flush=True)
    try: webbrowser.open('http://127.0.0.1:8000/usuarios/login/')
    except Exception: pass
    try:
        execute([VENV_PY,'manage.py','runserver','127.0.0.1:8000','--noreload'],env=env)
    except KeyboardInterrupt:
        print('Servidor detenido.')
    return 0

if __name__=='__main__':
    try: sys.exit(main())
    except Exception as exc:
        print('\nERROR:',exc,file=sys.stderr,flush=True)
        print('Verifica Python, conexión de red para pip y Docker Desktop si usa PostgreSQL.',file=sys.stderr)
        sys.exit(1)
