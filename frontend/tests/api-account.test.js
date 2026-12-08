import assert from 'node:assert/strict';
import test from 'node:test';
import { createServices } from '../src/di/container.js';
import { createAuthController } from '../src/features/auth/session-controller.js';
const user={id:7,username:'qa',first_name:'Nombre',last_name:'QA',email:'qa@example.invalid',telefono:'5551234567',displayName:'Nombre QA',role:'PACIENTE',activo:true,patientId:'3',physiotherapistId:null};
const response=(data)=>({ok:true,json:async()=>data});
test('registro por transporte Django con CSRF y mismo origen',async()=>{
  const calls=[];const app=createServices({mode:'api',fetchImpl:async(url,options)=>{calls.push(url);assert.equal(options.credentials,'same-origin');if(url.endsWith('/csrf/'))return response({csrfToken:'qa-token'});assert.equal(options.method,'POST');assert.equal(options.headers['X-CSRFToken'],'qa-token');return response({ok:true});}});
  await app.registerPatient({username:'qa'});assert.deepEqual(calls,['/api/v1/auth/csrf/','/api/v1/auth/register/']);
});
test('perfil propio valida identidad y elimina campos inesperados',async()=>{
  const app=createServices({mode:'api',fetchImpl:async(url)=>response({user:{...user,private:'no exponer'}})});
  const data=await app.getOwnProfile();assert.equal(data.email,user.email);assert.equal('private' in data,false);assert.equal('role' in data,false);
});
test('perfil rechaza respuesta de otra identidad',async()=>{
  const app=createServices({mode:'api',fetchImpl:async(url)=>response({user:url.endsWith('/auth/profile/')?{...user,id:8}:user})});
  await assert.rejects(app.getOwnProfile(),{code:'BAD_RESPONSE'});
});
test('refrescar perfil mantiene sesión y actualiza el nombre',async()=>{
  let displayName='Inicial';const controller=createAuthController({getSession:async()=>({mode:'api',user:{id:'7',role:'PACIENTE',displayName}})});
  await controller.bootstrap();displayName='Actualizado';await controller.refresh();assert.equal(controller.getState().session.user.displayName,'Actualizado');assert.equal(controller.getState().loading,false);
});
