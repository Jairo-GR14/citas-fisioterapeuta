"""STDIN vectors -> expected Django policy codes. Standard-library-only reference.

No Django imports, settings, app execution, environment files or database access.
Mirrors installed password_validation.py using difflib rather than JS port.
"""
import gzip
import json
from pathlib import Path
import re
import sys
import sysconfig
from difflib import SequenceMatcher

sys.stdin.reconfigure(encoding="utf-8")
sys.stdout.reconfigure(encoding="utf-8")

path = Path(sysconfig.get_path("purelib")) / "django" / "contrib" / "auth" / "common-passwords.txt.gz"
with gzip.open(path, "rt", encoding="utf-8") as stream:
    corpus = {line.strip() for line in stream}

def validate(vector):
    password = vector["password"]
    user = vector.get("user", {})
    errors = []
    for name in ("username", "first_name", "last_name", "email"):
        value = user.get(name)
        if not value or not isinstance(value, str):
            continue
        parts = [*re.split(r"\W+", value.lower()), value.lower()]
        for part in parts:
            p = password.lower()
            if len(p) >= 10 * len(part) and len(part) < 0.7 / 2 * len(p):
                continue
            if SequenceMatcher(a=p, b=part).quick_ratio() >= 0.7:
                errors.append("password_too_similar")
                break
        if errors:
            break
    if len(password) < 8:
        errors.append("password_too_short")
    if password.lower().strip() in corpus:
        errors.append("password_too_common")
    if password.isdigit():
        errors.append("password_entirely_numeric")
    return {"codes": errors, "strip": password.strip()}

print(json.dumps([validate(v) for v in json.load(sys.stdin)], ensure_ascii=True))
