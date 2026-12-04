"""Verifica sintaxis, sistema y test suite usando una BD de pruebas desechable."""
from pathlib import Path
import os,subprocess,sys
ROOT=Path(__file__).resolve().parents[1]
PY=ROOT/'.venv'/'Scripts'/'python.exe' if os.name=='nt' else ROOT/'.venv'/'bin'/'python'
if not PY.exists():
 print('Primero ejecuta 01_EJECUTAR_FISIO_CITAS.cmd para instalar dependencias.');sys.exit(1)
env=os.environ.copy()
env['FISIO_DB_ENGINE']='sqlite'
env['DJANGO_SECRET_KEY']='test-only-fixed-key-never-production'
env['DJANGO_DEBUG']='1'
for args in [('check',),('test','--noinput')]:
 cmd=[str(PY),'manage.py',*args]
 print('Ejecutando:',*cmd,flush=True)
 ret=subprocess.call(cmd,cwd=ROOT,env=env)
 if ret: sys.exit(ret)
print('Verificación de Django completada correctamente.')
