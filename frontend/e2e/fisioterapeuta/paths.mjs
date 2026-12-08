import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync } from 'node:fs';
export const root=fileURLToPath(new URL('../../../',import.meta.url));
export const frontend=path.join(root,'frontend');
const candidates=[path.join(root,'.venv','Scripts','python.exe'), path.join(root,'..','.venv','Scripts','python.exe')];
export const python=process.env.QA_PYTHON ?? candidates.find(p=>existsSync(p)) ?? candidates[0];
export const qaDocs=path.join(root,'docs','qa');
export const pointer=path.join(qaDocs,'ULTIMA_CORRIDA_FISIOTERAPEUTA.json');
export const modules=['auth','agenda','clinical','treatments','progress','recipes','finalization','notifications','security','interface'];
export const readJSON=p=>JSON.parse(readFileSync(p,'utf8'));
export function writeJSON(p,v){
  mkdirSync(path.dirname(p),{recursive:true});
  writeFileSync(p+'.new',JSON.stringify(v,null,2));renameSync(p+'.new',p);
}
export function registryArg(args=process.argv.slice(2)){
  const i=args.indexOf('--registry');
  return i>=0?path.resolve(args[i+1]):readJSON(pointer).registry;
}
export function validateRegistry(p){
  const r=readJSON(p);
  if(r.schema!==2||path.resolve(path.dirname(p))!==path.resolve(r.directory))throw Error('Registro QA inválido');
  const approved=path.join(process.env.LOCALAPPDATA,'Temp','opencode');
  const expected=`fisio-physio-e2e-${r.id}`;
  if(!/^[A-Za-z0-9-]+$/.test(r.id)||path.dirname(r.directory)!==approved||path.basename(r.directory)!==expected)
    throw Error('Corrida fuera del directorio QA autorizado');
  for(const run of r.runs){
    if(!modules.includes(run.module)||run.directory!==path.join(r.directory,run.module)||run.campaignId!==r.id)
      throw Error('Ejecución de otra corrida');
    if((run.selectedIds??[]).some(id=>!r.plan.some(t=>t.id===id)))throw Error('Caso seleccionado no pertenece al plan');
    if(readFileSync(path.join(run.directory,'QA_ONLY'),'utf8')!=='FISIO_PHYSIO_E2E')throw Error('Marcador QA ausente');
  }
  return r;
}
