"""PolÃ­tica compartida de exportaciÃ³n/auditorÃ­a. Nunca imprime valores secretos."""
import base64
import hashlib
import html
import io
import json
import os
from pathlib import Path
import re
import urllib.parse
import zipfile

REDACTED = "[REDACTED]"
SENSITIVE = re.compile(r"^(password\d*|passwd|secret(?:key)?|authorization|proxyauthorization|cookies?|setcookie|csrftoken|xcsrftoken|sessionid|qaadminsession|qaintegralsession|storagestate|sessionstorage|accesstoken|refreshtoken|apikey|token)$", re.I)
EMBEDDED = re.compile(r"data:application/zip;base64,([A-Za-z0-9+/=]+)")
FORBIDDEN = re.compile(r"(^|/)(__pycache__|private)(/|$)|\.(pyc|sqlite3?(?:-[^/]*)?|db|wal|shm|env|tmp|new|har|webm|mp4)$|(^|/)(?:secrets|credentials|cookies|storage[-_]?state|session[-_]?storage)\.(jsonl?|txt|log)$", re.I)
IMAGE_EXT = {".png", ".jpg", ".jpeg"}
TEXT_EXT = {".json", ".jsonl", ".html", ".htm", ".txt", ".log", ".md", ".trace", ".network", ".css", ".js", ".svg", ".new"}

def sha(data):
    return hashlib.sha256(data).hexdigest()

def long_path(path):
    """Python/Windows: las rutas de adjuntos Playwright superan MAX_PATH."""
    path=Path(path).resolve()
    if os.name=="nt" and not str(path).startswith("\\\\?\\"):
        return Path("\\\\?\\"+str(path))
    return path

def normalized(key):
    return re.sub(r"[^a-z0-9]", "", key.lower())

def lines_json(path):
    if not Path(path).exists():
        return []
    return [json.loads(line) for line in Path(path).read_text(encoding="utf-8").splitlines() if line]

class Policy:
    def __init__(self, secrets=(), images=()):
        self.secrets = sorted({s for s in secrets if isinstance(s,str) and len(s)>=8}, key=len, reverse=True)
        variants = set()
        for s in self.secrets:
            variants.update((s, json.dumps(s,ensure_ascii=True)[1:-1], html.escape(s,quote=True),
                             urllib.parse.quote(s,safe=""), base64.b64encode(s.encode()).decode()))
        self.variants = sorted(variants,key=len,reverse=True)
        self.images = set(images)

    def text(self, text):
        for s in self.variants:
            text = text.replace(s,REDACTED)
        text = re.sub(r"\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}",REDACTED,text,flags=re.I)
        text = re.sub(r"(?im)^(\s*(?:authorization|proxy-authorization|cookie|set-cookie|x-csrftoken|x-api-key)\s*:).*$",r"\1 [REDACTED]",text)
        text = re.sub(r"(?i)((?:csrf.?token|sessionid|qa_integral_session|qa_admin_session|api[_-]?key|access[_-]?token|refresh[_-]?token)=)[^&;\s\"'<>]+", r"\1[REDACTED]",text)
        return text

    def obj(self, obj):
        if isinstance(obj,list):
            return [self.obj(x) for x in obj]
        if isinstance(obj,str):
            return self.text(obj)
        if not isinstance(obj,dict):
            return obj
        if obj.get("type")=="Buffer" and isinstance(obj.get("data"),list):
            clean=self.content(bytes(obj["data"]),"buffer.txt")
            return {"type":"Buffer","data":list(clean)}
        result = {}
        header = obj.get("name", "")
        secret_header = isinstance(header,str) and SENSITIVE.fullmatch(normalized(header))
        selector = str(obj.get("selector",""))
        for k,v in obj.items():
            if SENSITIVE.fullmatch(normalized(k)) or (k=="value" and (secret_header or re.search(r"password|passwd",selector,re.I))):
                result[k] = REDACTED
            elif k=="body" and isinstance(v,str) and str(obj.get("contentType","")).startswith(("application/json","text/")):
                try:
                    raw=base64.b64decode(v,validate=True)
                    result[k]=base64.b64encode(self.content(raw,"embedded.json" if "json" in obj["contentType"] else "embedded.txt")).decode()
                except (ValueError,UnicodeError):
                    result[k]=self.text(v)
            else:
                result[k]=self.obj(v)
        return result

    def archive(self,data):
        output=io.BytesIO()
        with zipfile.ZipFile(io.BytesIO(data)) as source, zipfile.ZipFile(output,"w",zipfile.ZIP_DEFLATED) as target:
            for entry in source.infolist():
                if entry.is_dir():
                    continue
                if ".." in Path(entry.filename).parts or entry.filename.startswith(("/", "\\")) or FORBIDDEN.search(entry.filename):
                    raise ValueError("ZIP contiene archivo no publicable")
                if any(secret in entry.filename for secret in self.variants):
                    raise ValueError("Nombre de archivo contiene secreto")
                target.writestr(entry.filename,self.content(source.read(entry.filename),entry.filename))
        return output.getvalue()

    def content(self,data,name):
        suffix=Path(name).suffix.lower()
        if any(secret in name for secret in self.variants):
            raise ValueError("Nombre de archivo contiene secreto")
        if suffix in IMAGE_EXT:
            if sha(data) not in self.images:
                raise ValueError("Imagen sin atestaciÃ³n de mÃ¡scara/inspecciÃ³n")
            return data
        if suffix==".zip":
            return self.archive(data)
        # Recursos de traza tienen nombre hash sin extensiÃ³n: solo JSON/texto; imÃ¡genes reconocidas por firma.
        if data.startswith((b"\x89PNG", b"\xff\xd8")):
            if sha(data) not in self.images:
                raise ValueError("Imagen embebida sin atestaciÃ³n")
            return data
        if not data:
            return data
        text=data.decode("utf-8")  # Fallo cerrado ante binarios desconocidos.
        if suffix in (".json",".jsonl",".trace",".network") or name.startswith("resources/"):
            if suffix==".network":
                return b""  # La red solo se publica como mÃ©todo/ruta/status.
            try:
                if suffix in (".trace",".jsonl"):
                    records=[json.loads(line) for line in text.splitlines() if line]
                    # No se publican snapshots, imÃ¡genes de traza, cabeceras ni estado de navegador.
                    records=[r for r in records if r.get("type") not in ("resource-snapshot","frame-snapshot","screencast-frame")]
                    return ("\n".join(json.dumps(self.obj(r),ensure_ascii=False) for r in records)+"\n").encode()
                return json.dumps(self.obj(json.loads(text)),ensure_ascii=False,indent=2).encode()
            except json.JSONDecodeError:
                if suffix==".json":
                    raise ValueError("JSON invÃ¡lido")
        if suffix in (".html",".htm"):
            text=EMBEDDED.sub(lambda m:"data:application/zip;base64,"+base64.b64encode(self.archive(base64.b64decode(m[1]))).decode(),text)
        return self.text(text).encode()

    def inspect(self,data,name,findings):
        suffix=Path(name).suffix.lower()
        if any(secret in name for secret in self.variants):
            findings.append({"file":"[REDACTED-PATH]","reason":"secret-in-filename"})
            return
        if FORBIDDEN.search(name):
            findings.append({"file":name,"reason":"forbidden-path"})
        if suffix==".zip":
            try:
                with zipfile.ZipFile(io.BytesIO(data)) as archive:
                    for entry in archive.namelist():
                        if not entry.endswith("/"):self.inspect(archive.read(entry),name+"!"+entry,findings)
            except (ValueError,zipfile.BadZipFile):
                findings.append({"file":name,"reason":"invalid-zip"})
            return
        if suffix in IMAGE_EXT or data.startswith((b"\x89PNG",b"\xff\xd8")):
            if sha(data) not in self.images:findings.append({"file":name,"reason":"unattested-image"})
            return
        try:text=data.decode("utf-8")
        except UnicodeError:
            findings.append({"file":name,"reason":"unknown-binary"});return
        if any(secret in text for secret in self.variants):
            findings.append({"file":name,"reason":"known-secret"})
        if re.search(r"\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}",text,re.I):
            findings.append({"file":name,"reason":"authorization-value"})
        if re.search(r"(?im)^\s*(?:authorization|cookie|set-cookie|x-csrftoken|x-api-key)\s*:\s*(?!\[REDACTED\]\s*$)\S+",text):
            findings.append({"file":name,"reason":"raw-sensitive-header"})
        def walk(value):
            if isinstance(value,list):
                for item in value:walk(item)
            if not isinstance(value,dict):return
            if value.get("type")=="Buffer" and isinstance(value.get("data"),list):
                try:self.inspect(bytes(value["data"]),name+"!buffer.txt",findings)
                except (ValueError,TypeError):findings.append({"file":name,"reason":"invalid-buffer"})
            if value.get("type") in ("frame-snapshot","resource-snapshot","screencast-frame"):
                findings.append({"file":name,"reason":"forbidden-snapshot"})
            header=value.get("name","")
            selector=str(value.get("selector",""))
            for k,v in value.items():
                sensitive=SENSITIVE.fullmatch(normalized(k)) or (
                    k=="value" and ((isinstance(header,str) and SENSITIVE.fullmatch(normalized(header))) or re.search(r"password|passwd",selector,re.I)))
                if sensitive and v not in (None,"",REDACTED):
                    findings.append({"file":name,"reason":"sensitive-field"})
                if k=="body" and isinstance(v,str) and str(value.get("contentType","")).startswith(("application/json","text/")):
                    try:self.inspect(base64.b64decode(v,validate=True),name+("!body.json" if "json" in value["contentType"] else "!body.txt"),findings)
                    except ValueError:pass
                walk(v)
        if suffix in (".json",".trace",".jsonl",".network"):
            try:
                if suffix in (".trace",".jsonl",".network"):
                    for line in text.splitlines():
                        if line:walk(json.loads(line))
                else:walk(json.loads(text))
            except json.JSONDecodeError:
                findings.append({"file":name,"reason":"invalid-json"})
        if suffix in (".html",".htm"):
            for match in EMBEDDED.finditer(text):
                self.inspect(base64.b64decode(match[1]),name+"!report.zip",findings)

def audit_tree(root,secrets=(),image_hashes=None):
    root=long_path(root)
    manifest_path=root/"sanitization.json"
    if not manifest_path.exists():
        return {"passed":False,"findings":[{"reason":"missing-sanitization-manifest"}]}
    manifest=json.loads(manifest_path.read_text(encoding="utf-8"))
    policy=Policy(secrets,image_hashes if image_hashes is not None else manifest["imageHashes"])
    findings=[];count=0
    expected=manifest["files"]
    for file in root.rglob("*"):
        if not file.is_file() or file in (root/"sanitization.json",root/"audit.json"):continue
        relative=file.relative_to(root).as_posix();data=file.read_bytes();count+=1
        if expected.get(relative)!=sha(data):findings.append({"file":relative,"reason":"hash-not-attested"})
        policy.inspect(data,relative,findings)
    for name in expected:
        if not(root/name).is_file():findings.append({"file":name,"reason":"missing-file"})
    return {"passed":not findings,"filesInspected":count,"imagePolicy":manifest["imagePolicy"],
            "findings":findings}
