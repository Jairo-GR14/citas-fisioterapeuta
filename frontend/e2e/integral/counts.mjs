// Categorías mutuamente excluyentes; un retry no es un caso adicional.
export function summarize(plan, runs, events){
  const keys=['executed','passed','failed','skipped','blocked','interrupted','notExecuted'];
  const counts=Object.fromEntries(keys.map(k=>[k,0]));
  const cases=plan.map(p=>{
    const attempts=[];
    const indexes=new Map();
    for(const e of events.filter(e=>e.id===p.id&&['testBegin','testEnd'].includes(e.type))){
      const key=`${e.module??''}:${e.retry??0}`;
      if(e.type==='testBegin'){
        indexes.set(key,attempts.length);
        attempts.push({...e,status:'interrupted',incomplete:true});
      }else if(indexes.has(key))attempts[indexes.get(key)]={...e,incomplete:false};
      else{indexes.set(key,attempts.length);attempts.push({...e,incomplete:false});}
    }
    const began=attempts.length>0;
    const owner=runs.find(r=>r.selectedIds?.includes(p.id));
    let status='notExecuted';
    if(attempts.length){
      const s=attempts.at(-1).status;
      status=({passed:'passed',failed:'failed',timedOut:'failed',skipped:'skipped',interrupted:'interrupted'})[s]??'interrupted';
      if(attempts.at(-1).annotations?.some(a=>a.type==='blocked'))status='blocked';
    }else if(began)status='interrupted';
    else if(owner?.blockedReason)status='blocked';
    counts[status]++;
    if(attempts.length?attempts.some(a=>a.status!=='skipped'):began)counts.executed++;
    return {...p,status,attempts,retries:attempts.filter(a=>a.retry>0).length};
  });
  const mandatory=cases.filter(c=>c.mandatory!==false);
  const complete=mandatory.length>0&&mandatory.every(c=>c.status==='passed');
  const infrastructureErrors=[...new Set([
    ...runs.flatMap(r=>r.infrastructureErrors??[]),
    ...events.filter(e=>e.type==='infrastructureError').map(e=>e.message??'Error de infraestructura de Playwright')
  ])];
  if(!runs.length)infrastructureErrors.push('No hay ejecuciones de Playwright verificables');
  if(complete&&mandatory.some(c=>!runs.some(r=>r.module===c.attempts.at(-1)?.module&&r.selectedIds?.includes(c.id))))
    infrastructureErrors.push('Hay casos obligatorios aprobados sin ejecución registrada verificable');
  for(const run of runs){
    const label=run.module??'sin módulo';
    if(run.status!=='completed'){
      infrastructureErrors.push(`${label}: ejecución de Playwright no completada`);
      continue;
    }
    const moduleEvents=events.filter(e=>typeof run.module==='string'&&e.module===run.module);
    const lastTestIndex=moduleEvents.findLastIndex(e=>e.type==='testBegin'||e.type==='testEnd');
    // Ignorar runEnd del inventario --list: solo vale el cierre posterior a los tests.
    const endings=moduleEvents.filter((e,i)=>e.type==='runEnd'&&i>lastTestIndex);
    if(lastTestIndex<0||endings.length!==1){
      infrastructureErrors.push(`${label}: falta un runEnd terminal único de la ejecución`);
      continue;
    }
    const failedTests=cases.some(c=>{
      const last=c.attempts.at(-1);
      return last?.module===run.module&&(c.status==='failed'||
        (c.status==='passed'&&c.attempts.some(a=>a.status==='failed'||a.status==='timedOut')));
    });
    const failedFinalTests=cases.some(c=>c.attempts.at(-1)?.module===run.module&&c.status==='failed');
    const status=endings[0].status;
    // exit=1/runEnd=failed con tests fallidos es fallo funcional, no de infraestructura.
    const success=run.exitCode===0&&status==='passed'&&!failedFinalTests;
    const functionalFailure=run.exitCode===1&&status==='failed'&&failedTests;
    if(!success&&!functionalFailure)
      infrastructureErrors.push(`${label}: código de salida y runEnd no acreditan un cierre coherente de Playwright`);
  }
  const flaky=cases.filter(c=>c.status==='passed'&&c.attempts.some(a=>a.status==='failed'||a.status==='timedOut')).length;
  const verdict=complete&&infrastructureErrors.length===0&&flaky===0?'APROBADO':'NO APROBADO';
  return {planned:plan.length,...counts,attempts:cases.reduce((n,c)=>n+c.attempts.length,0),
    retries:cases.reduce((n,c)=>n+c.retries,0),flaky,verdict,infrastructureErrors,cases};
}
