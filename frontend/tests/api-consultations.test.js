import test from 'node:test';
import assert from 'node:assert/strict';
import { createConsultationRepository } from '../src/infrastructure/api/consultations-repository.js';
import { createDjangoSessionRepository } from '../src/infrastructure/api/session-repository.js';
const item = {id:'7', appointmentId:'9', patientId:'2', physiotherapistId:'3', serviceId:'4', patientName:'Paciente prueba', physiotherapistName:'Fisio prueba', serviceName:'Servicio', motivo:null, date:'2026-12-07', time:'10:00', status:'EN_PROCESO', consultationStatus:'EN_PROCESO', startedAt:'2026-12-07T10:00:00', finishedAt:null, createdAt:null, updatedAt:null, estimatedCostCents:45050, finalCostCents:null, finalCost:null, clinicalNotesRestricted:false, valoracionInicial:'', diagnostico:'', informacionAtencion:'', observaciones:''};
const json = (payload, status=200) => new Response(JSON.stringify(payload), {status, headers:{'Content-Type':'application/json'}});
function harness() {
  const calls=[];
  const session=createDjangoSessionRepository({fetchImpl:async (url,opts)=>{
    calls.push({url,...opts});
    if(url.endsWith('/auth/csrf/')) return json({csrfToken:'test-token'});
    return json(url.includes('?') ? {items:[item]} : {item});
  }});
  return {calls,repo:createConsultationRepository(session)};
}
test('listado, detalle, inicio, valoración y cierre usan rutas reales y CSRF',async()=>{
  const {calls,repo}=harness();
  assert.equal((await repo.listConsultations({estado:'EN_PROCESO',buscar:'prueba'})).items[0].id,'7');
  await repo.getConsultation({id:'7'});
  await repo.startConsultation({appointmentId:'9'});
  await repo.saveAssessment({id:'7',data:{diagnostico:'prueba'}});
  await repo.finishConsultation({id:'7',finalCostCents:55075});
  assert.deepEqual(calls.map(c=>[c.method,c.url]),[['GET','/api/v1/consultas/?estado=EN_PROCESO&buscar=prueba'],['GET','/api/v1/consultas/7/'],['GET','/api/v1/auth/csrf/'],['POST','/api/v1/consultas/'],['PATCH','/api/v1/consultas/7/valoracion/'],['POST','/api/v1/consultas/7/finalizar/']]);
  for(const c of calls.slice(3)) {assert.equal(c.headers['X-CSRFToken'],'test-token');assert.equal(c.credentials,'same-origin');}
  assert.deepEqual(JSON.parse(calls[3].body),{appointmentId:'9'});
  assert.deepEqual(JSON.parse(calls[4].body),{diagnostico:'prueba'});
  assert.deepEqual(JSON.parse(calls[5].body),{costoFinalCents:55075});
});
test('no envía IDs inválidos, revisión mock, autoría ni costos decimales como centavos',async()=>{
  const {calls,repo}=harness();
  assert.throws(()=>repo.getConsultation({id:'../7'}),{code:'VALIDATION_ERROR'});
  assert.throws(()=>repo.saveAssessment({id:'7',data:{physiotherapistId:'1'}}),{code:'VALIDATION_ERROR'});
  assert.throws(()=>repo.saveAssessment({id:'7',data:{revision:1}}),{code:'VALIDATION_ERROR'});
  assert.throws(()=>repo.finishConsultation({id:'7',finalCostCents:4.5}),{code:'VALIDATION_ERROR'});
  assert.equal(calls.length,0);
});
test('proyección restringida elimina notas y campos desconocidos',async()=>{
  const repo=createConsultationRepository({request:async()=>({item:{...item,clinicalNotesRestricted:true,diagnostico:'privado',password:'secreto'}})});
  const result=(await repo.getConsultation({id:'7'})).item;
  for(const k of ['diagnostico','valoracionInicial','observaciones','informacionAtencion','password']) assert.equal(Object.hasOwn(result,k),false);
});
test('rechaza respuestas inválidas sin usar mock',async()=>{
  const repo=createConsultationRepository({request:async()=>({item:{...item,estimatedCostCents:'45050'}})});
  await assert.rejects(repo.getConsultation({id:'7'}),{code:'BAD_RESPONSE'});
  await assert.rejects(repo.listConsultations(),{code:'BAD_RESPONSE'});
});
test('conserva errores de autorización y conflicto de Django',async()=>{
  for(const [status,code] of [[403,'FORBIDDEN'],[409,'CONFLICT']]) {
    const session=createDjangoSessionRepository({fetchImpl:async()=>json({error:{code,message:'rechazado'}},status)});
    await assert.rejects(createConsultationRepository(session).getConsultation({id:'7'}),{code,message:'rechazado'});
  }
});
