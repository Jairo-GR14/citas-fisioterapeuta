"""Crea SOLO una cuenta administradora de demostración en una BD vacía/nueva.
No sobreescribe cuentas existentes. No usa credenciales ni datos del equipo.
"""
from pathlib import Path
import os
import secrets
import stat
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()
from django.contrib.auth import get_user_model
from usuarios.models import PerfilUsuario

ROOT = Path(__file__).resolve().parents[1]
cred = ROOT / '.local' / 'credenciales_admin.txt'
user_model = get_user_model()
username = 'admin'
if user_model.objects.filter(username=username).exists():
    print('La cuenta admin ya existe; NO se cambió su contraseña.')
    if cred.exists():
        print('Credenciales de primer inicio:', cred)
else:
    password = secrets.token_urlsafe(15) + 'A1!'
    user = user_model.objects.create_superuser(
        username=username, email='admin@example.test', password=password,
        first_name='Administrador', last_name='Local'
    )
    PerfilUsuario.objects.get_or_create(usuario=user, defaults={
        'rol': PerfilUsuario.Rol.ADMINISTRADOR, 'activo': True
    })
    cred.parent.mkdir(exist_ok=True)
    cred.write_text('Usuario: admin\nContraseña: ' + password + '\n' +
                    'Cuenta únicamente para desarrollo local. No publiques este archivo.\n',encoding='utf-8')
    try: cred.chmod(stat.S_IRUSR | stat.S_IWUSR)
    except Exception: pass
    print('Cuenta de demostración creada. Consulta:',cred)
