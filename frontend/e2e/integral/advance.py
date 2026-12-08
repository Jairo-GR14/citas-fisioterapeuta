"""Intervención de fixture: simula que llegó la fecha, sin alterar estado ni ID."""
import json, os, sys, subprocess
from datetime import timedelta
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
os.environ['DJANGO_SETTINGS_MODULE'] = 'qa_settings'
import django
django.setup()
from django.db import connection, transaction
from django.utils import timezone
from citas.models import Cita
from consultas.models import Consulta
from django.conf import settings
qa = Path(os.environ['QA_INT_RUN_DIR']).resolve()
assert qa.name == 'flow' and (qa/'QA_ONLY').read_text() == 'FISIO_INTEGRAL_E2E'
assert not (qa/'time-transition.json').exists()
check=json.loads((qa/'qa-db-check.json').read_text(encoding='utf-8'))
assert check['isolated'] and check['database']=='fisio_citas_qa_integral' and check['port']=='55436'
meta=json.loads(subprocess.check_output(['docker','inspect','jgr-fisio-postgres-qa-integral'],text=True))[0]
assert meta['State']['Running']
assert meta['HostConfig']['PortBindings']['5432/tcp']==[{'HostIp':'127.0.0.1','HostPort':'55436'}]
assert len(meta['Mounts'])==1 and meta['Mounts'][0]['Name']=='jgr-fisio-postgres-qa-integral-data'
assert meta['Mounts'][0]['Destination']=='/var/lib/postgresql/data'
with connection.cursor() as cursor:
    cursor.execute('SELECT current_database(), current_user')
    assert cursor.fetchone()==('fisio_citas_qa_integral','fisio_qa_integral')
manifest=json.loads((qa/'manifest.json').read_text(encoding='utf-8'))
assert len(sys.argv)==2 and sys.argv[1].isdigit()
with transaction.atomic():
    row=Cita.objects.select_for_update().get(pk=int(sys.argv[1]))
    assert Cita.objects.count()==1 and not Consulta.objects.exists()
    assert row.estado=='CONFIRMADA' and str(row.paciente_id)==manifest['patientId']
    assert row.fecha.isoformat()==manifest['date'] and row.fecha>timezone.localdate()
    assert row.servicio.nombre=='QA Integral servicio' and row.fisioterapeuta.usuario.usuario.username=='qa.integral.physio'
    old=row.fecha
    new=old-timedelta(days=7)
    assert new<timezone.localdate() and new.isoweekday()==old.isoweekday()
    assert Cita.objects.filter(pk=row.pk,estado='CONFIRMADA',fecha=old).update(fecha=new)==1
    row.refresh_from_db()
    assert row.estado=='CONFIRMADA' and row.fecha==new
    result={'intervention':'QA fixture date only; no clinical transition','appointmentId':str(row.pk),'oldDate':old.isoformat(),'newDate':new.isoformat(),'time':row.hora.isoformat(),'status':row.estado}
(qa/'time-transition.json').write_text(json.dumps(result),encoding='utf-8')
print(json.dumps(result))
