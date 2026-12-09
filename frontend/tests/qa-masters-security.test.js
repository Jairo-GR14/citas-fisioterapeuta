import test from 'node:test';
import assert from 'node:assert/strict';
import { createServices } from '../src/di/container.js';
const users=['admin.demo','recepcion.demo','fisio.demo','paciente.demo'];
const patient={nombre:'QA',apellidos:'Ficticio',email:'qa.matrix@example.invalid',telefono:'',fecha_nacimiento:'',direccion:'',contacto_emergencia:'',telefono_emergencia:''};
const credentials={username:'qa.matrix',password1:'Zorro!972Luna',password2:'Zorro!972Luna'};
const professional={nombre:'QA',apellidos:'Ficticio',email:'qa.matrix@example.invalid',telefono:'',especialidad:'',cedula_profesional:'QA-CED-SEGURIDAD',descripcion:''};
const service={nombre:'QA matrix',descripcion:'',precio_base:'19.99',duracion_minutos:'',activo:true};
const writes=[
  ['createPatient',{data:{...patient,...credentials}},[0,1]],
  ['updatePatient',{id:'patient-1',data:patient},[0,1]],
  ['deactivatePatient',{id:'patient-1'},[0]],
  ['createPhysiotherapist',{data:{...professional,...credentials}},[0]],
  ['updatePhysiotherapist',{id:'physio-1',data:professional},[0]],
  ['setPhysiotherapistActive',{id:'physio-1',activo:false,expectedActive:true},[0]],
  ['createService',{data:service},[0]],
  ['updateService',{id:'service-1',data:service},[0]],
];
for(let role=0;role<4;role++)test(`QA role ${users[role]}: all prohibited valid writes deny before persistence`,async()=>{
  const app=createServices({sleep:async()=>{}});await app.login({username:users[role],password:'Demo123!'});
  for(const [method,input,allowed] of writes)if(!allowed.includes(role))
    await assert.rejects(app[method](structuredClone(input)),e=>e.code==='FORBIDDEN',method);
});
test('QA no credentials in all returned master DTOs or dashboard after both account creations',async()=>{
  const app=createServices({sleep:async()=>{}});await app.login({username:users[0],password:'Demo123!'});
  const p=await app.createPatient({data:{...patient,...credentials}});
  const f=await app.createPhysiotherapist({data:{...professional,...credentials,email:'qa.professional@example.invalid',username:'qa.professional'}});
  const all=[p,f,await app.listPatients(),await app.listPhysiotherapists(),await app.listServices(),await app.getDashboard()];
  function scan(x){if(!x||typeof x!=='object')return;for(const[k,v]of Object.entries(x)){assert.ok(!/password|secret|token/i.test(k),k);if(typeof v==='string')assert.ok(!v.includes(credentials.password1));scan(v);}}
  scan(all);
  await assert.rejects(app.login({username:credentials.username,password:credentials.password1}),e=>e.code==='INVALID_CREDENTIALS');
});
