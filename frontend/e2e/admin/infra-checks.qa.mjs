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
  const interrupted=summarize(plan,[],[end('one','passed'),{type:'testBegin',id:'one',retry:1},end('two','passed')]);
  assert.equal(interrupted.interrupted,1);assert.equal(interrupted.attempts,3);assert.equal(interrupted.retries,1);
  assert.equal(interrupted.verdict,'NO APROBADO');
});
test('fallos de infraestructura impiden aprobación',()=>{
  const r=summarize(plan,[{infrastructureErrors:['worker failed']}],[end('one','passed'),end('two','passed')]);
  assert.equal(r.verdict,'NO APROBADO');
});
test('todos los casos PASS no bastan sin salida cero y runEnd passed terminal',()=>{
  const scenarios=[
    {run:{exitCode:1},events:[...passedEvents(),runEnd('passed')]},
    {run:{exitCode:2},events:[...passedEvents(),runEnd('passed')]},
    {run:{exitCode:null},events:[...passedEvents(),runEnd('passed')]},
    {run:{exitCode:undefined},events:[...passedEvents(),runEnd('passed')]},
    {run:{exitCode:'0'},events:[...passedEvents(),runEnd('passed')]},
    {run:{},events:passedEvents()},
    {run:{},events:[runEnd('passed'),...passedEvents()]}, // Cierre de --list, no del test run.
    {run:{},events:[...passedEvents(),runEnd('failed')]},
    {run:{exitCode:1},events:[...passedEvents(),runEnd('failed')]},
    {run:{},events:[...passedEvents(),runEnd('interrupted')]},
    {run:{},events:[...passedEvents(),runEnd('timedout')]},
    {run:{},events:[...passedEvents(),runEnd('passed'),runEnd('passed')]},
    {run:{status:'running'},events:[...passedEvents(),runEnd('passed')]},
    {run:{status:'interrupted'},events:[...passedEvents(),runEnd('passed')]},
    {run:{selectedIds:['one']},events:[...passedEvents(),runEnd('passed')]},
    {run:{},events:[...passedEvents(),{type:'runEnd',module:'other',status:'passed'}]},
    {run:{},events:[...passedEvents(),runEnd('passed'),{type:'infrastructureError',module:'auth',message:'worker failed'}]}
  ];
  for(const [i,scenario] of scenarios.entries()){
    const r=summarize(plan,[{...completedRun(),...scenario.run}],scenario.events);
    assert.equal(r.verdict,'NO APROBADO',`scenario ${i}`);
    assert.equal(r.passed,2);assert.equal(r.failed,0);
    assert.ok(r.infrastructureErrors.length>0,`scenario ${i}: infraestructura, no fallo funcional`);
  }
  assert.equal(summarize(plan,[],passedEvents()).verdict,'NO APROBADO');
});
test('salida 1 y runEnd failed conservan los fallos funcionales sin inventar infraestructura',()=>{
  const events=[{...end('one','failed'),module:'auth'},{...end('two','passed'),module:'auth'},runEnd('failed')];
  const result=summarize(plan,[{...completedRun(),exitCode:1}],events);
  assert.equal(result.verdict,'NO APROBADO');assert.equal(result.failed,1);
  assert.deepEqual(result.infrastructureErrors,[]);
  const abnormal=summarize(plan,[{...completedRun(),exitCode:2}],events);
  assert.equal(abnormal.failed,1);assert.ok(abnormal.infrastructureErrors.length>0);
});
test('runEnd de inventario no contamina el cierre real posterior',()=>{
  const result=summarize(plan,[completedRun()],[runEnd('passed'),...passedEvents(),runEnd('passed')]);
  assert.equal(result.verdict,'APROBADO');assert.deepEqual(result.infrastructureErrors,[]);
});
test('flaky con cierre normal sigue siendo calidad funcional, no fallo de infraestructura',()=>{
  const events=[{...end('one','failed'),module:'auth'},...passedEvents().map(e=>
    e.id==='one'?{...e,retry:1}:e),runEnd('passed')];
  const result=summarize(plan,[completedRun()],events);
  assert.equal(result.verdict,'NO APROBADO');assert.equal(result.flaky,1);
  assert.deepEqual(result.infrastructureErrors,[]);
});
test('registro rechaza ejecuciones ajenas y traversal sin mezclar históricos',()=>{
  const directory=mkdtempSync(path.join(process.env.LOCALAPPDATA,'Temp','opencode','fisio-admin-e2e-infra-'));
  const id=path.basename(directory).slice('fisio-admin-e2e-'.length);
  const moduleDir=path.join(directory,'auth');mkdirSync(moduleDir);writeFileSync(path.join(moduleDir,'QA_ONLY'),'FISIO_ADMIN_E2E');
  const registry={schema:2,id,directory,plan,runs:[{module:'auth',directory:moduleDir,campaignId:id,selectedIds:['one']}]};
  const file=path.join(directory,'registry.json');writeJSON(file,registry);assert.equal(validateRegistry(file).id,id);
  registry.runs[0].campaignId='another-campaign';writeJSON(file,registry);assert.throws(()=>validateRegistry(file));
  registry.runs[0].campaignId=id;registry.id='../outside';writeJSON(file,registry);assert.throws(()=>validateRegistry(file));
});
test('regresión de saneamiento/auditoría recursiva Python',()=>{
  const r=spawnSync(python,['e2e/admin/test_evidence_policy.py'],{cwd:frontend,encoding:'utf8',
    env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});
  assert.equal(r.status,0,r.stderr);
});
