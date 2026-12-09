import assert from 'node:assert/strict';
import test from 'node:test';
import { createServices } from '../src/di/container.js';
import { createAuthController } from '../src/features/auth/session-controller.js';
const user={id:7,username:'qa',first_name:'Nombre',last_name:'QA',email:'qa@example.invalid',telefono:'5551234567',displayName:'Nombre QA',role:'PACIENTE',activo:true,patientId:'3',physiotherapistId:null};
const patientDetails={fecha_nacimiento:'2000-01-01',direccion:'Calle QA',contacto_emergencia:'Contacto QA',telefono_emergencia:'5550000000'};
const response=(data)=>({ok:true,json:async()=>data});
test('registro por transporte Django con CSRF y mismo origen',async()=>{
  const calls=[];const app=createServices({mode:'api',fetchImpl:async(url,options)=>{calls.push(url);assert.equal(options.credentials,'same-origin');if(url.endsWith('/csrf/'))return response({csrfToken:'qa-token'});assert.equal(options.method,'POST');assert.equal(options.headers['X-CSRFToken'],'qa-token');return response({ok:true});}});
  await app.registerPatient({username:'qa'});assert.deepEqual(calls,['/api/v1/auth/csrf/','/api/v1/auth/register/']);
});
test('perfil propio valida identidad y elimina campos inesperados',async()=>{
  const app=createServices({mode:'api',fetchImpl:async(url)=>response({user:{...user,patientDetails:{...patientDetails,antecedentes_medicos:'privado'},private:'no exponer'}})});
  const data=await app.getOwnProfile();assert.equal(data.email,user.email);assert.equal('private' in data,false);assert.equal('role' in data,false);assert.equal(data.direccion,'Calle QA');assert.equal(data.telefono_emergencia,'5550000000');assert.equal('antecedentes_medicos' in data,false);
});
test('perfil rechaza respuesta de otra identidad',async()=>{
  const app=createServices({mode:'api',fetchImpl:async(url)=>response({user:url.endsWith('/auth/profile/')?{...user,id:8}:user})});
  await assert.rejects(app.getOwnProfile(),{code:'BAD_RESPONSE'});
});
test('refrescar perfil mantiene sesión y actualiza el nombre',async()=>{
  let displayName='Inicial';const controller=createAuthController({getSession:async()=>({mode:'api',user:{id:'7',role:'PACIENTE',displayName}})});
  await controller.bootstrap();displayName='Actualizado';await controller.refresh();assert.equal(controller.getState().session.user.displayName,'Actualizado');assert.equal(controller.getState().loading,false);
});

test('perfil paciente actualiza datos propios mediante PATCH con CSRF',async()=>{
  const app=createServices({mode:'api',fetchImpl:async(url,options)=>{
    if(url.endsWith('/csrf/'))return response({csrfToken:'qa-token'});
    if(url.endsWith('/auth/profile/')){
      assert.equal(options.method,'PATCH');assert.equal(options.headers['X-CSRFToken'],'qa-token');
      assert.deepEqual(JSON.parse(options.body),patientDetails);
      return response({user:{...user,patientDetails}});
    }
    return response({user});
  }});
  const result=await app.updateOwnProfile(patientDetails);assert.equal(result.fecha_nacimiento,'2000-01-01');assert.equal(result.contacto_emergencia,'Contacto QA');
});
test('perfil rechaza datos adicionales malformados o de otro rol',async()=>{
  const admin={...user,role:'ADMINISTRADOR',patientId:null};
  for(const [account,details] of [[user,{...patientDetails,fecha_nacimiento:'2026-02-30'}],[user,{...patientDetails,direccion:12}],[admin,patientDetails]]){
    const app=createServices({mode:'api',fetchImpl:async(url)=>response({user:url.endsWith('/auth/profile/')?{...account,patientDetails:details}:account})});
    await assert.rejects(app.getOwnProfile(),{code:'BAD_RESPONSE'});
  }
});
