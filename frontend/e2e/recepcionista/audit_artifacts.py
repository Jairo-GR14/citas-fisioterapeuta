"""Audita TODO el árbol publicable (incluidos ZIP y reportes HTML embebidos)."""
import argparse
import json
import os
import re
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent / "admin"))
from evidence_policy import audit_tree, lines_json, sha, long_path

ROOT = Path(__file__).resolve().parents[3]
parser = argparse.ArgumentParser()
parser.add_argument("--registry")
parser.add_argument("--seal", action="store_true")
args = parser.parse_args()
pointer = ROOT / "docs" / "qa" / "ULTIMA_CORRIDA_RECEPCIONISTA.json"
registry_file = Path(args.registry or json.loads(pointer.read_text(encoding="utf-8"))["registry"])
registry = json.loads(registry_file.read_text(encoding="utf-8"))
approved = (Path(os.environ["LOCALAPPDATA"]) / "Temp" / "opencode").resolve()
directory = Path(registry["directory"]).resolve()
if (registry["schema"] != 2 or not re.fullmatch(r"[A-Za-z0-9-]+", registry["id"])
        or directory.parent != approved or directory.name != "fisio-recepcionista-e2e-" + registry["id"]
        or registry_file.resolve().parent != directory):
    raise SystemExit("Registro de auditoría no autorizado")
reports = []
all_secrets = []
all_images = []
for run in registry["runs"]:
    folder = Path(run["directory"])
    if (run["campaignId"] != registry["id"] or folder.resolve().parent != directory
            or folder.name != run["module"] or (folder / "QA_ONLY").read_text() != "FISIO_RECEPCIONISTA_E2E"):
        raise SystemExit("Ejecución ajena a la corrida")
    secrets = lines_json(folder / "private" / "secrets.jsonl")
    images = [x["sha256"] for x in lines_json(folder / "private" / "screenshots.jsonl")]
    all_secrets.extend(secrets); all_images.extend(images)
    source = folder / "export-sanitized"
    reports.append({"module": run["module"], "source": "sanitized-run", **audit_tree(source, secrets, images)})
    publication = ROOT / "docs" / "qa" / "evidencias" / "recepcionista" / registry["id"] / run["module"]
    if publication.exists():
        reports.append({"module": run["module"], "source": "publication", **audit_tree(publication, secrets, images)})
destination = long_path(ROOT / "docs" / "qa" / "evidencias" / "recepcionista" / registry["id"])
destination.mkdir(parents=True, exist_ok=True)
if args.seal:
    files = {p.relative_to(destination).as_posix(): sha(p.read_bytes()) for p in destination.rglob("*")
             if p.is_file() and p not in (destination / "sanitization.json", destination / "audit.json")}
    (destination / "sanitization.json").write_text(json.dumps({"schema": 2, "files": files, "imageHashes": sorted(set(all_images)),
        "imagePolicy": "Solo hashes de capturas atestadas por fixture, contra el almacén privado de esta corrida."}), encoding="utf-8")
if (destination / "sanitization.json").exists():
    reports.append({"module": "campaign", "source": "publication", **audit_tree(destination, all_secrets, all_images)})
result = {"schema": 2, "campaignId": registry["id"], "passed": bool(reports) and all(r["passed"] for r in reports), "reports": reports}
(destination / "audit.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
print(json.dumps({"campaignId": result["campaignId"], "passed": result["passed"],
                  "treesInspected": len(reports), "findings": sum(len(r["findings"]) for r in reports)}))
raise SystemExit(not result["passed"])
