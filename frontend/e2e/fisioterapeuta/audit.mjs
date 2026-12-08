import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { root,frontend,python,qaDocs,registryArg } from './paths.mjs';

const registryFile=registryArg();
const result=spawnSync(python,['e2e/fisioterapeuta/audit_artifacts.py','--registry',registryFile],
  {cwd:frontend,encoding:'utf8',env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});
process.stdout.write(result.stdout??'');
process.stderr.write(result.stderr??'');
process.exitCode=result.status??1;
