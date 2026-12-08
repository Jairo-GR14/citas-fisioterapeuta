"""Exporta Ãºnicamente evidencia saneada; raw, sesiones, BD y secretos quedan privados."""
import json
import os
from pathlib import Path
import sys
from uuid import uuid4
from evidence_policy import Policy, lines_json, sha, audit_tree, long_path

def export_run(run):
    run=Path(run).resolve()
    approved=(Path(os.environ["LOCALAPPDATA"])/"Temp"/"opencode").resolve()
    if approved not in run.parents or not run.parent.name.startswith("fisio-integral-e2e-"):
        raise ValueError("Directorio no autorizado")
    run=long_path(run)
    if(run/"QA_ONLY").read_text()!="FISIO_INTEGRAL_E2E":raise ValueError("No es ejecuciÃ³n QA")
    if (run/"private"/"guard-failed").exists():
        raise ValueError("Captura de secretos incompleta: evidencia en cuarentena")
    secrets=lines_json(run/"private"/"secrets.jsonl")
    screenshots=lines_json(run/"private"/"screenshots.jsonl")
    policy=Policy(secrets,[x["sha256"] for x in screenshots])
    stage=run/("quarantine-"+uuid4().hex)
    stage.mkdir()
    files={}
    def copy(source,target):
        if source.is_dir():
            for p in source.rglob("*"):
                if p.is_file():copy(p,target/p.relative_to(source))
            return
        if any(secret in target.relative_to(stage).as_posix() for secret in policy.variants):
            raise ValueError("Nombre de evidencia no publicable")
        data=policy.content(source.read_bytes(),source.name)
        target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(data)
        files[target.relative_to(stage).as_posix()]=sha(data)
    for name in ("html","test-results","results.json","qa-db-check.json","time-transition.json"):
        if(run/name).exists():copy(run/name,stage/name)
    for name in ("events.jsonl","execution.log","execution-errors.log"):
        if(run/"private"/name).exists():copy(run/"private"/name,stage/name)
    (stage/"sanitization.json").write_text(json.dumps({
        "schema":2,"files":files,"imageHashes":sorted(policy.images),
        "imagePolicy":"Capturas con inputs/textarea enmascarados; comprobaciÃ³n de secretos visibles conocidos. No OCR universal.",
        "redaction":"Historial completo de solicitudes/respuestas/cookies y claves sensibles; ZIP/HTML embebidos incluidos",
        "tracePolicy":"Solo acciones; sin DOM/red/imÃ¡genes/fuentes/storageState"}),encoding="utf-8")
    audit=audit_tree(stage,secrets)
    (stage/"audit.json").write_text(json.dumps(audit,indent=2),encoding="utf-8")
    if not audit["passed"]:raise ValueError("AuditorÃ­a de exportaciÃ³n rechazada; archivos en cuarentena")
    stage.rename(run/"export-sanitized")
    print(json.dumps({"exported":True,"files":len(files),"auditPassed":True}))

if __name__=="__main__":
    try:
        if len(sys.argv)!=3 or sys.argv[1]!="--export-run":raise ValueError("Usar --export-run DIRECTORIO_QA")
        export_run(sys.argv[2])
    except Exception as exc:
        # No imprimir payloads, valores o fragmentos de evidencia.
        print(json.dumps({"exported":False,"reason":type(exc).__name__}))
        raise SystemExit(1)
