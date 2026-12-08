import { spawnSync } from 'node:child_process';
import { frontend, python } from './paths.mjs';
const r = spawnSync(python, ['e2e/recepcionista/audit_artifacts.py', ...process.argv.slice(2)], {
  cwd: frontend, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, stdio: 'inherit' });
process.exitCode = r.status ?? 1;
