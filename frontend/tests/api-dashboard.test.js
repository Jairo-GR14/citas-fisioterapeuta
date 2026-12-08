import test from 'node:test';
import assert from 'node:assert/strict';
import { createDashboardRepository } from '../src/infrastructure/api/dashboard-repository.js';
import { createUseCases } from '../src/application/use-cases/create-services.js';
import { createServices } from '../src/di/container.js';

const user = { id:'1', role:'PACIENTE', patientId:'2', physiotherapistId:null };
const session = { mode:'api', user };
const appointment = { id:'3', patientId:'2', patientName:'Paciente', physiotherapistId:'4', physiotherapistName:'Fisio', serviceName:'Terapia', date:'2026-12-07', time:'09:00', status:'CONFIRMADA', estimatedCostCents:45050, observaciones:'privado' };
const metric = id => ({id, label:id, value:1, format:id==='ingreso_estimado'?'currency':'number',helperText:'Indicador real'});
const payload = {mode:'api',userId:'1',role:'PACIENTE',referenceDate:'2026-12-07',referenceTime:'08:00',metrics:['citas_pendientes','citas_completadas'].map(metric),appointments:[appointment],nextAppointment:appointment};
const repo = data => createDashboardRepository({request:async path=>{assert.equal(path,'/dashboard/');return data;}});
const bad = {code:'BAD_RESPONSE'};

test('panel real usa identidad de sesión y descarta campos clínicos',async()=>{
  const panel=await repo(payload).getRealSnapshot(user);
  assert.equal(panel.mode,'api'); assert.equal(panel.nextAppointment.estimatedCostCents,45050);
  assert.equal('observaciones' in panel.appointments[0],false); assert.equal('userId' in panel,false);
});
test('rechaza identidad, rol, métricas y datos ajenos o inválidos',async()=>{
  for(const data of [{...payload,userId:'99'},{...payload,role:'ADMINISTRADOR'}, {...payload,metrics:[metric('ingreso_estimado'),metric('citas_completadas')]},{...payload,referenceDate:'2026-02-30'}, {...payload,appointments:[{...appointment,patientId:'99'}]}, {...payload,nextAppointment:{...appointment,status:'UNKNOWN'}}]){
    await assert.rejects(repo(data).getRealSnapshot(user),bad);
  }
});
test('cuatro roles aceptan únicamente sus métricas',async()=>{
  for(const [role,ids] of Object.entries({ADMINISTRADOR:['total_pacientes','total_fisioterapeutas','citas_hoy','ingreso_estimado'],RECEPCIONISTA:['citas_hoy','total_pacientes','citas_pendientes'],FISIOTERAPEUTA:['citas_hoy','pacientes_atendidos','citas_pendientes'],PACIENTE:['citas_pendientes','citas_completadas']})){
    const result=await repo({...payload,role,metrics:ids.map(metric),appointments:[],nextAppointment:null}).getRealSnapshot({...user,role});
    assert.deepEqual(result.metrics.map(m=>m.id),ids);
  }
});
test('modo real nunca permite escenarios mock y conserva error del servidor',async()=>{
  const app=createUseCases({sessionRepository:{getSession:async()=>session},dashboardRepository:{getRealSnapshot:async()=>{throw Object.assign(new Error('prohibido'),{code:'FORBIDDEN'});}}});
  await assert.rejects(app.getDashboard({scenario:'empty'}),{code:'VALIDATION_ERROR'});
  await assert.rejects(app.getDashboard(),{code:'FORBIDDEN'});
});
test('cambio de sesión invalida respuesta real aun si conserva rol',async()=>{
  let current=session; let resolve; let started;
  const ready=new Promise(r=>{started=r;});
  const app=createUseCases({sessionRepository:{getSession:async()=>current},dashboardRepository:{getRealSnapshot:async()=>{started();return new Promise(r=>{resolve=r;});}}});
  const pending=app.getDashboard(); await ready; current={...session,user:{...user,id:'99'}}; resolve(payload);
  await assert.rejects(pending,{code:'UNAUTHENTICATED'});
});
test('DI real utiliza Django y cookies del mismo origen',async()=>{
  const paths=[];
  const app=createServices({mode:'api',fetchImpl:async(path,options)=>{
    paths.push(path); assert.equal(options.credentials,'same-origin');
    const data=path.endsWith('/auth/me/')?{user:{...user,id:1,username:'paciente',activo:true}}:payload;
    return {ok:true,json:async()=>data};
  }});
  assert.equal((await app.getDashboard()).appointments[0].id,'3');
  assert.deepEqual(paths,['/api/v1/auth/me/','/api/v1/dashboard/','/api/v1/auth/me/']);
});
