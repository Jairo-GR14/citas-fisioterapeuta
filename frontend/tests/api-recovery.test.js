import assert from 'node:assert/strict';
import test from 'node:test';
import { createServices } from '../src/di/container.js';
const response=data=>({ok:true,json:async()=>data});
test('recuperación usa POST, CSRF y datos limitados; nunca credenciales en URL',async()=>{
  const calls=[];
  const app=createServices({mode:'api',fetchImpl:async(url,options)=>{
    calls.push({url,options});if(url.endsWith('/csrf/'))return response({csrfToken:'qa-token'});
    assert.equal(options.credentials,'same-origin');assert.equal(options.method,'POST');assert.equal(options.headers['X-CSRFToken'],'qa-token');return response({ok:true});
  }});
  await app.requestRecovery({email:'qa@example.invalid',role:'ADMINISTRADOR'});
  await app.confirmRecovery({uid:'Nw',token:'test-only',new_password:'Ficticia!123',confirm:'Ficticia!123',id:999});
  assert.deepEqual(calls.map(x=>x.url),['/api/v1/auth/csrf/','/api/v1/auth/recovery/','/api/v1/auth/recovery/confirm/']);
  assert.deepEqual(JSON.parse(calls[1].options.body),{email:'qa@example.invalid'});
  assert.deepEqual(JSON.parse(calls[2].options.body),{uid:'Nw',token:'test-only',new_password:'Ficticia!123',confirm:'Ficticia!123'});
});
test('recuperación rechaza respuesta no confirmada',async()=>{
  const app=createServices({mode:'api',fetchImpl:async(url)=>response(url.endsWith('/csrf/')?{csrfToken:'qa-token'}:{ok:false})});
  await assert.rejects(app.requestRecovery({email:'qa@example.invalid'}),{code:'BAD_RESPONSE'});
  await assert.rejects(app.confirmRecovery({}),{code:'BAD_RESPONSE'});
});
test('contacto público limitado y sin datos de ejemplo por defecto',async()=>{
  let value={phone:'',email:'',private:'no exponer'};
  const app=createServices({mode:'api',fetchImpl:async(url,options)=>{assert.equal(url,'/api/v1/contacto-prioritario/');assert.equal(options.method,'GET');return response(value);}});
  assert.deepEqual(await app.getClinicContact(),{phone:'',email:''});
  value={phone:'javascript:bad',email:''};await assert.rejects(app.getClinicContact(),{code:'BAD_RESPONSE'});
  value={phone:'+525550001234',email:'clinic@example.invalid'};assert.deepEqual(await app.getClinicContact(),value);
});
