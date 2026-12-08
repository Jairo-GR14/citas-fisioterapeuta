import test from 'node:test';
import assert from 'node:assert/strict';
import {createCompletionApiRepository} from '../src/infrastructure/api/completion-repository.js';
import {createUseCases} from '../src/application/use-cases/create-services.js';
const admin={id:'1',role:'ADMINISTRADOR'};
const data={mode:'api',role:'ADMINISTRADOR',userId:'1',kind:'ingresos',page:1,pageSize:25,total:1,summary:{totalFinalCents:45025,withoutCost:1},items:[{id:'2026-12-01-1',month:'2026-12-01',service:'Terapia',quantity:1,totalCents:45025,private:'NO MOSTRAR'}]};
test('detalle administrativo usa filtros, centavos exactos y proyección explícita',async()=>{
  const repo=createCompletionApiRepository({request:async path=>{assert.equal(path,'/reportes/detalle/ingresos/?page=1&q=Terapia&start=2026-12-01');return data;}});
  const result=await repo.getDetailedReport(admin,{kind:'ingresos',q:'Terapia',start:'2026-12-01'});
  assert.equal(result.summary.totalFinalCents,45025);assert.equal(result.items[0].totalCents,45025);assert.equal('private' in result.items[0],false);
});
test('detalle rechaza identidad ajena, respuesta incompleta y tipos de reporte inyectados',async()=>{
  for(const payload of [{...data,userId:'2'},{...data,total:2},{...data,items:[{...data.items[0],totalCents:1.25}]}]) await assert.rejects(createCompletionApiRepository({request:async()=>payload}).getDetailedReport(admin,{kind:'ingresos'}),{code:'BAD_RESPONSE'});
  await assert.rejects(createCompletionApiRepository({request:()=>assert.fail('No enviar')}).getDetailedReport(admin,{kind:'../usuarios'}),{code:'VALIDATION_ERROR'});
});
test('detalle solo administrador en capa de aplicación',async()=>{
  for(const role of ['PACIENTE','RECEPCIONISTA','FISIOTERAPEUTA']){
    const app=createUseCases({sessionRepository:{getSession:async()=>({mode:'api',user:{id:'1',role}})},completionApiRepository:{getDetailedReport:()=>assert.fail('No enviar')}});
    await assert.rejects(app.getDetailedReport({kind:'citas'}),{code:'FORBIDDEN'});
  }
});
