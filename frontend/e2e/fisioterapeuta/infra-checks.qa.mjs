import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from './counts.mjs';
import { spawnSync } from 'node:child_process';
import { python,frontend,validateRegistry,writeJSON } from './paths.mjs';
import { mkdtempSync,mkdirSync,writeFileSync } from 'node:fs';
import path from 'node:path';
const plan=[{id:'one',title:'one',mandatory:true},{id:'two',title:'two',mandatory:true}];
const end=(id,status,retry=0)=>({type:'testEnd',id,status,retry});
const completedRun=()=>({module:'auth',status:'completed',exitCode:0,selectedIds:plan.map(p=>p.id)});
const passedEvents=()=>[end('one','passed'),end('two','passed')].map(e=>({...e,module:'auth'}));
const runEnd=status=>({type:'runEnd',module:'auth',status});
test('dictamen positivo solamente para todo el plan obligatorio aprobado',()=>{
  assert.equal(summarize(plan,[completedRun()],[...passedEvents(),runEnd('passed')]).verdict,'APROBADO');
  assert.equal(summarize([],[],[]).verdict,'NO APROBADO');
  assert.equal(summarize(plan,[],[end('one','passed')]).notExecuted,1);
  assert.equal(summarize(plan,[],[end('one','passed')]).verdict,'NO APROBADO');
});
test('categorías reales y exclusivas: skip, bloqueo, interrupción, pendiente y timeout',()=>{
  for(const [status,field] of [['skipped','skipped'],['interrupted','interrupted'],['timedOut','failed'],['failed','failed']]){
    const r=summarize(plan,[],[end('one',status)]);
    assert.equal(r[field],1);assert.equal(r.notExecuted,1);assert.equal(r.verdict,'NO APROBADO');
    assert.equal(r.executed,status==='skipped'?0:1);
  }
  const blocked=summarize(plan,[{selectedIds:['one'],blockedReason:'servicio no disponible'}],[]);
  assert.equal(blocked.blocked,1);assert.equal(blocked.notExecuted,1);
  assert.equal(summarize(plan,[],[{type:'testBegin',id:'one'}]).interrupted,1);
  assert.equal(summarize(plan,[],[{type:'testBegin',id:'one'},end('one','skipped')]).executed,0);
  assert.equal(summarize(plan,[],[{...end('one','skipped'),annotations:[{type:'blocked'}]}]).blocked,1);
});
test('reintentos preservados no duplican casos ni esconden flakiness',()=>{
  const r=summarize(plan,[],[end('one','failed'),end('one','passed',1),end('two','passed')]);
  assert.equal(r.planned,2);assert.equal(r.executed,2);assert.equal(r.attempts,3);
  assert.equal(r.retries,1);assert.equal(r.flaky,1);assert.equal(r.verdict,'NO APROBADO');
});
test('fallos de infraestructura impiden aprobación',()=>{
  const r=summarize(plan,[{infrastructureErrors:['worker failed']}],[end('one','passed'),end('two','passed')]);
  assert.equal(r.verdict,'NO APROBADO');
});
test('registro rechaza ejecuciones ajenas y traversal sin mezclar históricos',()=>{
  const directory=mkdtempSync(path.join(process.env.LOCALAPPDATA,'Temp','opencode','fisio-physio-e2e-infra-'));
  const id=path.basename(directory).slice('fisio-physio-e2e-'.length);
  const moduleDir=path.join(directory,'auth');mkdirSync(moduleDir);writeFileSync(path.join(moduleDir,'QA_ONLY'),'FISIO_PHYSIO_E2E');
  const registry={schema:2,id,directory,plan,runs:[{module:'auth',directory:moduleDir,campaignId:id,selectedIds:['one']}]};
  const file=path.join(directory,'registry.json');writeJSON(file,registry);assert.equal(validateRegistry(file).id,id);
  registry.runs[0].campaignId='another-campaign';writeJSON(file,registry);assert.throws(()=>validateRegistry(file));
  registry.id='../outside';writeJSON(file,registry);assert.throws(()=>validateRegistry(file));
});
test('regresión de saneamiento/auditoría recursiva Python',()=>{
  const r=spawnSync(python,['e2e/fisioterapeuta/test_evidence_policy.py'],{cwd:frontend,encoding:'utf8',
    env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});
  assert.equal(r.status,0,r.stderr+r.stdout);
});
