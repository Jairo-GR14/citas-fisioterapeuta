import test from 'node:test';
import assert from 'node:assert/strict';
import { createCompletionApiRepository } from '../src/infrastructure/api/completion-repository.js';
import { createUseCases } from '../src/application/use-cases/create-services.js';
import { createServices } from '../src/di/container.js';
import { featureLinksForSession } from '../src/features/navigation/routes.js';

const user = {id:'1',role:'PACIENTE',patientId:'2',physiotherapistId:null};
const admin = {...user,role:'ADMINISTRADOR',patientId:null};
const envelope = (data, actor=user) => ({mode:'api',role:actor.role,userId:actor.id,...data});
const notice = {id:'3',tipo:'CITA',titulo:'Cita',mensaje:'Confirmada',leida:false,fecha_creacion:'2026-12-07T12:00:00+00:00',fecha_lectura:null,private:'privado'};
const read = {...notice,leida:true,fecha_lectura:notice.fecha_creacion};
const rating = {id:'8',puntuacion:5,comentario:'Bien',private:'privado'};
const appointment = {appointmentId:'4',serviceName:'Terapia',fecha:'2026-12-07',calificacion:rating};
const item = {patients:1,physiotherapists:2,services:3,appointments:1,statusCounts:{PROGRAMADA:0,CONFIRMADA:0,EN_PROCESO:0,FINALIZADA:1,CANCELADA:0},totalFinalCompletedCents:42535,completedWithoutFinalCost:0,ratingsCount:1,averageRating:5,private:'privado'};
const bad = {code:'BAD_RESPONSE'};

test('notificaciones persistidas: listado, lectura individual y masiva con métodos reales',async()=>{
  const calls=[];
  const repo=createCompletionApiRepository({request:async(path,options)=>{calls.push([path,options]);return envelope(path.endsWith('leer-todas/')?{updated:1,unreadCount:0}:options?{item:read,unreadCount:0}:{items:[notice],unreadCount:1});}});
  const list=await repo.listMyNotifications(user);
  assert.equal(list.unreadCount,1);assert.equal('private' in list.items[0],false);
  assert.equal((await repo.markNotificationRead(user,{id:'3'})).item.leida,true);
  assert.equal((await repo.markAllNotificationsRead(user)).updated,1);
  assert.deepEqual(calls,[['/notificaciones/',undefined],['/notificaciones/3/leer/',{method:'POST',body:{}}],['/notificaciones/leer-todas/',{method:'POST',body:{}}]]);
});
test('calificaciones: consulta y registro usan identidad y DTO limitado',async()=>{
  const calls=[];const repo=createCompletionApiRepository({request:async(path,options)=>{calls.push([path,options]);return envelope(options?{item:{...rating,appointmentId:'4'}}:{items:[appointment]});}});
  assert.equal((await repo.listMyRatings(user)).items[0].calificacion.puntuacion,5);
  assert.equal('private' in (await repo.saveRating(user,{appointmentId:'4',data:{puntuacion:5,comentario:' Bien '}})).item,false);
  assert.deepEqual(calls,[['/calificaciones/me/',undefined],['/citas/4/calificacion/',{method:'POST',body:{puntuacion:5,comentario:'Bien'}}]]);
});
test('rechaza identificadores, campos inyectados y puntuaciones inválidas sin enviar',async()=>{
  const repo=createCompletionApiRepository({request:()=>assert.fail('No enviar')});
  await assert.rejects(repo.markNotificationRead(user,{id:'../me'}),{code:'VALIDATION_ERROR'});
  for(const data of [{puntuacion:6,comentario:''},{puntuacion:true,comentario:''},{puntuacion:5,comentario:'',patientId:'2'}]) await assert.rejects(repo.saveRating(user,{appointmentId:'4',data}),{code:'VALIDATION_ERROR'});
});
test('valida identidad y evita respuestas ajenas o malformadas',async()=>{
  for(const data of [{...envelope({items:[notice],unreadCount:1}),userId:'9'},envelope({items:[{...notice,leida:'false'}],unreadCount:1}),envelope({items:[notice],unreadCount:-1})]){
    await assert.rejects(createCompletionApiRepository({request:async()=>data}).listMyNotifications(user),bad);
  }
  await assert.rejects(createCompletionApiRepository({request:async()=>envelope({item:{...read,id:'9'},unreadCount:0})}).markNotificationRead(user,{id:'3'}),bad);
});
test('reporte conserva centavos finales y agregados, no notas privadas',async()=>{
  const repo=createCompletionApiRepository({request:async path=>{assert.equal(path,'/reportes/resumen/');return envelope({item,referenceDate:'2026-12-07'},admin);}});
  const result=await repo.getBasicReport(admin);assert.equal(result.item.totalFinalCompletedCents,42535);assert.equal('private' in result.item,false);
  await assert.rejects(createCompletionApiRepository({request:async()=>envelope({item:{...item,appointments:2},referenceDate:'2026-12-07'},admin)}).getBasicReport(admin),bad);
});
test('casos de uso reales bloquean rol incorrecto y preservan errores API',async()=>{
  const session={mode:'api',user};const app=createUseCases({sessionRepository:{getSession:async()=>session},completionApiRepository:{getBasicReport:()=>assert.fail('No enviar'),listMyRatings:async()=>{throw Object.assign(new Error('conflicto'),{code:'CONFLICT'});}}});
  await assert.rejects(app.getBasicReport(),{code:'FORBIDDEN'});await assert.rejects(app.listMyRatings(),{code:'CONFLICT'});
});
test('cambio de cuenta invalida respuesta complementaria pendiente',async()=>{
  let session={mode:'api',user};let resolve,started;const ready=new Promise(r=>{started=r;});
  const app=createUseCases({sessionRepository:{getSession:async()=>session},completionApiRepository:{listMyNotifications:async()=>{started();return new Promise(r=>{resolve=r;});}}});
  const pending=app.listMyNotifications();await ready;session={mode:'api',user:{...user,id:'9'}};resolve({items:[notice]});await assert.rejects(pending,{code:'UNAUTHENTICATED'});
});
test('DI API real usa sesión Django, CSRF y rutas del mismo origen',async()=>{
  const calls=[];const app=createServices({mode:'api',fetchImpl:async(path,options)=>{calls.push(path);assert.equal(options.credentials,'same-origin');const data=path.endsWith('/auth/me/')?{user:{...user,id:1,username:'paciente',activo:true}}:path.endsWith('/auth/csrf/')?{csrfToken:'token'}:envelope({item:read,unreadCount:0});if(options.method==='POST')assert.equal(options.headers['X-CSRFToken'],'token');return {ok:true,json:async()=>data};}});
  assert.equal((await app.markNotificationRead({id:'3'})).item.leida,true);
  assert.deepEqual(calls,['/api/v1/auth/me/','/api/v1/auth/csrf/','/api/v1/notificaciones/3/leer/','/api/v1/auth/me/']);
});
test('navegación complementaria habilitada según rol en modo real',()=>{
  for(const role of ['ADMINISTRADOR','RECEPCIONISTA','FISIOTERAPEUTA','PACIENTE']){
    const links=featureLinksForSession({user:{role}},'api').map(x=>x.to);
    assert.equal(links.includes('/notificaciones'),true);assert.equal(links.includes('/mis-calificaciones'),role==='PACIENTE');assert.equal(links.includes('/reportes'),role==='ADMINISTRADOR');
  }
});
