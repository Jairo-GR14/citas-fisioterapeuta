"""Produce a minimal patient QA result archive, never raw logs/DB/credentials."""
import base64, binascii, hashlib, json, re, sys, zipfile
from pathlib import Path

source, run, out = map(Path, sys.argv[1:4])
commit, exit_code = sys.argv[4], int(sys.argv[5])
plan = json.loads((source / 'plan-casos.json').read_text(encoding='utf-8-sig'))
raw_path = run / 'results.json'
raw = json.loads(raw_path.read_text(encoding='utf-8')) if raw_path.exists() else {}
found = {}
def visit(suite):
    for spec in suite.get('specs', []):
        match = re.match(r'^\[([^\]]+)\]', spec.get('title', ''))
        if match:
            found.setdefault(match[1], []).extend(spec.get('tests', []))
    for child in suite.get('suites', []):
        visit(child)
for suite in raw.get('suites', []):
    visit(suite)
rows = []
images = {}
for case in plan:
    cid = case['id']
    entries = found.get(cid, [])
    attempts = [r for t in entries for r in t.get('results', [])]
    state = 'NO_EJECUTADA'
    if len(entries) != 1 or len(attempts) != 1:
        state = 'INCONSISTENTE' if entries else state
    else:
        state = {'passed':'APROBADA','failed':'FALLIDA','timedOut':'FALLIDA','interrupted':'BLOQUEADA','skipped':'NO_EJECUTADA'}.get(attempts[0].get('status'),'INCONSISTENTE')
    evidence = []
    if state == 'APROBADA':
        for a in attempts[0].get('attachments', []):
            if a.get('contentType') != 'image/png':
                continue
            # Playwright JSON may serialize a Buffer attachment as base64.
            data = None
            if isinstance(a.get('body'), str) and a['body']:
                try:
                    data = base64.b64decode(a['body'], validate=True)
                except (ValueError, binascii.Error):
                    continue
            elif isinstance(a.get('path'), str) and a['path']:
                p = Path(a['path'])
                if not p.is_absolute():
                    p = run / p
                try:
                    p = p.resolve(strict=True)
                    if not p.is_relative_to(run.resolve()) or p.suffix.lower() != '.png':
                        continue
                    data = p.read_bytes()
                except OSError:
                    continue
            if data is None:
                continue
            if not data.startswith(b'\x89PNG\r\n\x1a\n'):
                continue
            safe = re.sub(r'[^A-Za-z0-9_-]', '_', cid)
            name = f'evidencias/{safe}-{len(evidence)+1}.png'
            images[name] = data
            evidence.append({'path':name,'sha256':hashlib.sha256(data).hexdigest()})
    rows.append({**case,'estado':state,'intentos':len(attempts),'evidencias':evidence})
counts = {s:sum(r['estado']==s for r in rows) for s in ('APROBADA','FALLIDA','BLOQUEADA','NO_EJECUTADA','INCONSISTENTE')}
extra = sorted(set(found)-{r['id'] for r in plan})
stats = raw.get('stats', {})
passed = len(plan)==46 and counts['APROBADA']==46 and not extra and exit_code==0 and not raw.get('errors') and all(r['evidencias'] for r in rows) and stats.get('expected')==46 and stats.get('unexpected')==0 and stats.get('flaky')==0 and stats.get('skipped')==0
result = {'commit':commit,'playwrightExitCode':exit_code,'counts':counts,'plan':len(plan),'extraIds':extra,'stats':stats,'dictamen':'APROBADO' if passed else 'REVISAR','cases':rows,'note':'SQLite QA aislada. Revisar visualmente las capturas antes de compartir.'}
with zipfile.ZipFile(out,'x',zipfile.ZIP_DEFLATED) as z:
    z.writestr('resultados-paciente.json',json.dumps(result,ensure_ascii=False,indent=2))
    for name,data in images.items():
        z.writestr(name,data)
with zipfile.ZipFile(out) as z:
    assert z.testzip() is None
print('DICTAMEN:', result['dictamen'], counts)
print('PAQUETE QA:', out)
sys.exit(0 if passed else 1)
