import base64
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile
from evidence_policy import Policy, REDACTED, long_path

OLD="OldSessionSecret123456789"
NEW="NewSessionSecret123456789"
PASSWORD="RandomPassword123456789"
TOKEN="CSRFSecret12345678901234567890"

class EvidenceTests(unittest.TestCase):
    def test_old_new_cookies_passwords_and_headers(self):
        policy=Policy([OLD,NEW,PASSWORD,TOKEN])
        event={"headers":[{"name":"Cookie","value":OLD},{"name":"Authorization","value":"Bearer "+NEW}],
               "csrfToken":TOKEN,"password":PASSWORD,"previous":OLD,"current":NEW}
        clean=policy.content(json.dumps(event).encode(),"x.json")
        findings=[];policy.inspect(clean,"x.json",findings)
        self.assertEqual(findings,[])
        for secret in [OLD,NEW,PASSWORD,TOKEN]:self.assertNotIn(secret,clean.decode())

    def test_unknown_sensitive_fields_are_redacted(self):
        clean=Policy().content(b'{"authorization":"unknown-value","cookies":[{"value":"old"}],"csrfToken":"unknown-token"}',"x.json")
        self.assertTrue(all(v==REDACTED for v in json.loads(clean).values()))

    def test_embedded_html_zip_and_base64_attachment(self):
        buffer=io.BytesIO()
        body=base64.b64encode(json.dumps({"password":PASSWORD}).encode()).decode()
        with zipfile.ZipFile(buffer,"w") as z:
            z.writestr("report.json",json.dumps({"old":OLD,"attachments":[{"contentType":"application/json","body":body}]}))
        raw=('<html>data:application/zip;base64,'+base64.b64encode(buffer.getvalue()).decode()+'</html>').encode()
        policy=Policy([OLD,PASSWORD]);clean=policy.content(raw,"index.html")
        findings=[];policy.inspect(clean,"index.html",findings);self.assertEqual(findings,[])
        findings=[];policy.inspect(raw,"index.html",findings);self.assertTrue(findings)

    def test_unattested_images_fail_closed(self):
        with self.assertRaises(ValueError):Policy().content(b"\x89PNGunsafe","x.png")
        findings=[];Policy().inspect(b"\x89PNGunsafe","x.png",findings);self.assertTrue(findings)

    def test_db_session_and_python_cache_paths_rejected(self):
        for name in ["db.sqlite3","storageState.json","cookies.json","__pycache__/x.pyc","private/secrets.jsonl"]:
            buffer=io.BytesIO()
            with zipfile.ZipFile(buffer,"w") as z:z.writestr(name,b'{}')
            with self.assertRaises(ValueError):Policy().archive(buffer.getvalue())

    def test_logs_and_encoded_secrets(self):
        raw=f"Cookie: {OLD}\nAuthorization: Bearer {NEW}\nX-CSRFToken: {TOKEN}\n{PASSWORD}"
        policy=Policy([OLD,NEW,TOKEN,PASSWORD])
        clean=policy.content(raw.encode(),"execution.log")
        findings=[];policy.inspect(clean,"execution.log",findings);self.assertEqual(findings,[])

    def test_buffer_attachments_do_not_bypass_secret_scan(self):
        policy=Policy([OLD])
        raw=json.dumps({"body":{"type":"Buffer","data":list(OLD.encode())}}).encode()
        clean=policy.content(raw,"x.json")
        self.assertNotEqual(json.loads(clean)["body"]["data"],list(OLD.encode()))
        findings=[];policy.inspect(raw,"x.json",findings);self.assertTrue(findings)
        findings=[];policy.inspect(clean,"x.json",findings);self.assertEqual(findings,[])

    def test_secret_in_filename_is_quarantined(self):
        with self.assertRaises(ValueError):Policy([OLD]).content(b"{}","trace-"+OLD+".json")
        findings=[];Policy([OLD]).inspect(b"{}","trace-"+OLD+".json",findings)
        self.assertEqual(findings[0]["file"],"[REDACTED-PATH]")

    def test_windows_long_attachment_paths_export_without_reexecuting_tests(self):
        from sanitize_trace import export_run
        directory=Path(tempfile.mkdtemp(prefix="fisio-integral-e2e-infra-",dir=Path(os.environ["LOCALAPPDATA"])/"Temp"/"opencode"))
        run=directory/"auth";run.mkdir();(run/"QA_ONLY").write_text("FISIO_INTEGRAL_E2E")
        nested=long_path(run/"test-results"/("case-"+"long-"*35)/"attachments"/"result.json")
        nested.parent.mkdir(parents=True);nested.write_text('{"status":"passed"}')
        export_run(run)
        self.assertTrue((run/"export-sanitized"/"audit.json").exists())

    def test_guard_failure_prevents_export(self):
        from sanitize_trace import export_run
        directory=Path(tempfile.mkdtemp(prefix="fisio-integral-e2e-infra-",dir=Path(os.environ["LOCALAPPDATA"])/"Temp"/"opencode"))
        run=directory/"auth";run.mkdir();(run/"QA_ONLY").write_text("FISIO_INTEGRAL_E2E")
        private=run/"private";private.mkdir();(private/"guard-failed").write_text("evidenceGuard incomplete")
        with self.assertRaises(ValueError):export_run(run)
        self.assertFalse((run/"export-sanitized").exists())

    def test_qa_settings_ignore_production_like_environment(self):
        directory=Path(tempfile.mkdtemp(prefix="fisio-integral-e2e-infra-",dir=Path(os.environ["LOCALAPPDATA"])/"Temp"/"opencode"))
        run=directory/"auth";run.mkdir();(run/"QA_ONLY").write_text("FISIO_INTEGRAL_E2E")
        root=Path(__file__).resolve().parents[3]
        env={**os.environ,"QA_INT_RUN_DIR":str(run),"QA_INT_DJANGO_KEY":"qa-test-only-key",
             "QA_INT_DB_NAME":"fisio_citas_qa_integral","QA_INT_DB_USER":"fisio_qa_integral",
             "QA_INT_DB_PASSWORD":"qa-pass","QA_INT_DB_HOST":"127.0.0.1","QA_INT_DB_PORT":"55436",
             "QA_INT_DB_CONTAINER":"jgr-fisio-postgres-qa-integral","QA_INT_DB_VOLUME":"jgr-fisio-postgres-qa-integral-data",
             "DJANGO_SECRET_KEY":"production-like-test-placeholder","FISIO_DB_ENGINE":"postgres",
             "FISIO_DB_NAME":"fisio_citas","FISIO_DB_HOST":"external.invalid","FISIO_DB_PORT":"55434",
             "PYTHONDONTWRITEBYTECODE":"1","PYTHONPATH":os.pathsep.join([str(Path(__file__).parent),str(root)])}
        code=("import qa_settings as s; "
              "assert s.DATABASES['default']['ENGINE']=='django.db.backends.postgresql'; "
              "assert s.DATABASES['default']['NAME']=='fisio_citas_qa_integral'; "
              "assert s.DATABASES['default']['PORT']=='55436'; "
              "assert s.SECRET_KEY=='qa-test-only-key'; "
              "assert s.MAILERS['default']['BACKEND'].endswith('locmem.EmailBackend'); "
              "assert s.CACHES['default']['BACKEND'].endswith('LocMemCache'); "
              "assert s.STORAGES['default']['BACKEND'].endswith('FileSystemStorage')")
        result=subprocess.run([sys.executable,"-c",code],env=env,capture_output=True,text=True)
        self.assertEqual(result.returncode,0,result.stderr+result.stdout)

if __name__=="__main__":unittest.main()
