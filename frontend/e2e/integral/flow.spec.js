import { test, expect, api, login, manifest } from './fixtures.js';
import { spawnSync } from 'node:child_process';
import { python, frontend } from './paths.mjs';

const serviceName='QA Integral servicio';
const treatmentName='QA Integral movilidad';
const progressName='QA Integral avance visible';
const indication='QA Integral indicaciones visibles';
const privateNote='QA_INTEGRAL_PRIVATE_SENTINEL';
const comment='QA Integral calificacion';
const physioUser='qa.integral.physio';
async function fillNamed(page, data){for(const [k,v] of Object.entries(data))await page.locator(`[name="${k}"]`).fill(v);}
async function fillLabels(scope,data){for(const [k,v] of Object.entries(data))await scope.getByLabel(k,{exact:true}).fill(v);}
async function clickWrite(page,button,method,route,status){
  const pending=page.waitForResponse(r=>new URL(r.url()).pathname===`/api/v1/${route}`&&r.request().method()===method,{timeout:15000});
  await button.click();const response=await pending;expect(response.status(),`${method} ${route}`).toBe(status);return response.json();
}
async function get(page,route){const r=await api(page,'GET',route);expect(r.status,`GET ${route}`).toBe(200);return r.body;}
async function switchRole(page,username,role,first=false){
  if(!first){await clickWrite(page,page.getByRole('button',{name:'Cerrar sesión',exact:true}),'POST','auth/logout/',200);await expect(page).toHaveURL('/login');}
  expect((await login(page,username)).status()).toBe(200);
  await expect(page).toHaveURL(`/panel/${role.toLowerCase()}`);
}
async function capture(page,name){await page.screenshot({path:test.info().outputPath(name+'.png'),fullPage:true});}

test('INT-01 flujo integral de cuatro roles sobre una cita real',async({page})=>{
  let physioId, serviceId, appointmentId, consultationId, treatmentId, progressId, recipeId;
  await test.step('01 administrador crea profesional, servicio y horario en React',async()=>{
    await switchRole(page,'qa.admin','ADMINISTRADOR',true);
    await page.goto('/fisioterapeutas/nuevo');
    await fillNamed(page,{nombre:'QA Integral',apellidos:'Profesional',username:physioUser,email:'qa.integral.physio@example.invalid',password1:process.env.QA_INT_PASSWORD,password2:process.env.QA_INT_PASSWORD});
    const professional=await clickWrite(page,page.getByRole('button',{name:'Guardar',exact:true}),'POST','fisioterapeutas/',201);
    physioId=String(professional.item.id);await expect(page).toHaveURL(`/fisioterapeutas/${physioId}`);
    await page.goto('/servicios/nuevo');
    await fillNamed(page,{nombre:serviceName,descripcion:'QA Integral ficticio',precio_base:'450.25',duracion_minutos:'60'});
    const service=await clickWrite(page,page.getByRole('button',{name:'Guardar',exact:true}),'POST','servicios/',201);
    serviceId=String(service.item.id);expect(service.item.precioBaseCents).toBe(45025);
    await expect(page).toHaveURL(`/servicios/${serviceId}`);
    await page.goto(`/fisioterapeutas/${physioId}/horarios`);
    await page.getByLabel(/^Día/).selectOption(String(manifest.weekday));
    await fillLabels(page,{'Hora de inicio':'10:00','Hora de fin':'12:00'});
    await clickWrite(page,page.getByRole('button',{name:'Registrar horario',exact:true}),'POST',`fisioterapeutas/${physioId}/horarios/`,201);
    await expect(page.getByText('Horario registrado.',{exact:true})).toBeVisible();
    expect((await get(page,`fisioterapeutas/${physioId}/horarios/`)).items).toHaveLength(1);
    await capture(page,'01-horario');
  });
  await test.step('02 paciente reserva el servicio nuevo desde React',async()=>{
    await switchRole(page,'qa.patient','PACIENTE');await page.goto('/citas/nueva');
    const booking=page.locator('form.appointments-booking-form');
    for(const [label,id] of [[/^Fisioterapeuta/,physioId],[/^Servicio/,serviceId],[/^Motivo de consulta/,manifest.reasonId]]){
      const field=booking.getByLabel(label);
      await expect(field).toBeVisible();
      await expect(field.locator(`option[value=${JSON.stringify(id)}]`)).toHaveCount(1);
      await field.selectOption(id);
      await expect(field).toHaveValue(id);
    }
    await page.getByLabel('Fecha',{exact:true}).fill(manifest.date);
    const available=booking.getByLabel(/^Hora disponible/);
    await expect(available.locator('option[value="10:00"]')).toHaveCount(1);await available.selectOption('10:00');
    const booked=await clickWrite(page,page.getByRole('button',{name:'Agendar cita',exact:true}),'POST','citas/',201);
    appointmentId=String(booked.item.id);expect(booked.item).toMatchObject({patientId:manifest.patientId,physiotherapistId:physioId,serviceId,status:'PROGRAMADA',estimatedCostCents:45025,date:manifest.date,time:'10:00'});
    await expect(page).toHaveURL(`/citas/${appointmentId}`);await expect(page.getByRole('heading',{name:serviceName})).toBeVisible();await capture(page,'02-reserva');
  });
  await test.step('03 recepcion confirma exactamente la misma cita',async()=>{
    await switchRole(page,'qa.recepcion','RECEPCIONISTA');await page.goto(`/citas/${appointmentId}`);
    await clickWrite(page,page.getByRole('button',{name:'Confirmar cita',exact:true}),'PATCH',`citas/${appointmentId}/estado/`,200);
    await expect(page).toHaveURL('/citas');
    expect((await get(page,`citas/${appointmentId}/`)).item.status).toBe('CONFIRMADA');
    await page.goto(`/citas/${appointmentId}`);await expect(page.getByRole('heading',{name:serviceName})).toBeVisible();await capture(page,'03-confirmada');
  });
  await test.step('04 fixture temporal explícito: solo fecha, sin cambiar estado ni ID',async()=>{
    const r=spawnSync(python,['e2e/integral/advance.py',appointmentId],{cwd:frontend,env:process.env,encoding:'utf8'});
    expect(r.status,'Avance de fixture QA; comprobar time-transition.json').toBe(0);
    const advance=JSON.parse(r.stdout);expect(advance).toMatchObject({appointmentId,oldDate:manifest.date,status:'CONFIRMADA'});
    expect((await get(page,`citas/${appointmentId}/`)).item).toMatchObject({date:advance.newDate,status:'CONFIRMADA',physiotherapistId:physioId,patientId:manifest.patientId});
  });
  await test.step('05 fisioterapeuta inicia y guarda valoración clínica en React',async()=>{
    await switchRole(page,physioUser,'FISIOTERAPEUTA');await page.goto(`/citas/${appointmentId}`);
    const started=await clickWrite(page,page.getByRole('button',{name:'Iniciar atención',exact:true}),'POST','consultas/',201);
    consultationId=String(started.item.id);expect(started.item).toMatchObject({appointmentId,status:'EN_PROCESO',consultationStatus:'EN_PROCESO'});
    await expect(page).toHaveURL(`/clinica/citas/${appointmentId}`);
    await fillLabels(page,{'Valoración inicial':'QA Integral valoración','Diagnóstico':'QA Integral diagnóstico','Información de atención':'QA Integral atención','Observaciones':privateNote});
    await clickWrite(page,page.getByRole('button',{name:'Guardar valoración',exact:true}),'PATCH',`consultas/${consultationId}/valoracion/`,200);
    const persisted=await get(page,`consultas/${consultationId}/`);expect(persisted.item).toMatchObject({appointmentId,diagnostico:'QA Integral diagnóstico',consultationStatus:'EN_PROCESO'});
  });
  await test.step('06 tratamiento, progreso y receta persistidos mediante formularios React',async()=>{
    const treatment=page.locator('form').filter({has:page.getByRole('heading',{name:'Nuevo tratamiento',exact:true})});
    await fillLabels(treatment,{'Nombre':treatmentName,'Descripción':'QA Integral descripción','Objetivo':'QA Integral objetivo'});
    const tr=await clickWrite(page,treatment.getByRole('button',{name:'Guardar',exact:true}),'POST',`consultas/${consultationId}/tratamientos/`,201);treatmentId=String(tr.item.id);
    await expect(page.getByText(treatmentName,{exact:true})).toBeVisible();
    const progress=page.locator('form').filter({has:page.getByRole('heading',{name:'Registrar progreso',exact:true})});
    await fillLabels(progress,{'Movilidad':'QA Integral movilidad observada','Dolor (0–10)':'3','Ejercicios realizados':'QA Integral ejercicios','Avances':progressName,'Observaciones clínicas privadas':privateNote,'Recomendaciones':'QA Integral recomendaciones'});
    const pr=await clickWrite(page,progress.getByRole('button',{name:'Guardar',exact:true}),'POST',`consultas/${consultationId}/progreso/`,201);progressId=String(pr.item.id);
    await expect(page.locator("dd").filter({hasText:progressName})).toHaveText(progressName);
    await page.goto(`/indicaciones/citas/${appointmentId}`);
    await fillLabels(page,{'Indicaciones':indication,'Ejercicios':'QA Integral ejercicio','Repeticiones':'10','Frecuencia':'Diaria','Duración':'7 días','Recomendaciones':'QA Integral recomendación','Restricciones':'QA Integral sin carga'});
    const re=await clickWrite(page,page.getByRole('button',{name:'Guardar receta',exact:true}),'POST',`recetas/consulta/${consultationId}/`,201);recipeId=String(re.item.id);
    await expect(page.getByText(indication,{exact:true})).toBeVisible();await capture(page,'06-receta');
  });
  await test.step('07 fisioterapeuta finaliza con costo final distinto del estimado',async()=>{
    await page.goto(`/clinica/citas/${appointmentId}`);await page.getByLabel('Costo final (MXN)',{exact:true}).fill('500.75');
    page.once('dialog',d=>d.accept());
    await clickWrite(page,page.getByRole('button',{name:'Finalizar atención',exact:true}),'POST',`consultas/${consultationId}/finalizar/`,200);
    await expect(page.getByText('Costo final: $500.75 MXN',{exact:true})).toBeVisible();
    expect((await get(page,`consultas/${consultationId}/`)).item).toMatchObject({appointmentId,status:'FINALIZADA',consultationStatus:'FINALIZADA',finalCostCents:50075});
    await capture(page,'07-finalizada');
  });
  await test.step('08 paciente consulta seguimiento y receta, califica una sola vez',async()=>{
    await switchRole(page,'qa.patient','PACIENTE');await page.goto('/mi-progreso');
    await expect(page.getByText(treatmentName,{exact:true})).toBeVisible();await expect(page.locator("dd").filter({hasText:progressName})).toHaveText(progressName);
    await expect(page.locator('main')).not.toContainText(privateNote);
    const history=await get(page,'pacientes/me/seguimiento/');
    expect(history.items).toContainEqual(expect.objectContaining({id:progressId,consulta_id:consultationId,nivel_dolor:3,avances:progressName}));
    expect(history.treatments).toContainEqual(expect.objectContaining({id:treatmentId,consulta_id:consultationId,nombre:treatmentName}));expect(JSON.stringify(history)).not.toContain(privateNote);
    await capture(page,'08-seguimiento');
    await page.goto('/mis-indicaciones');await expect(page.getByText(indication,{exact:true})).toBeVisible();
    const recipes=await get(page,'recetas/me/');expect(recipes.items).toContainEqual(expect.objectContaining({id:recipeId,indicaciones:indication}));
    await page.goto('/mis-calificaciones');await page.getByLabel(/^Calificación/).selectOption('4');await page.getByLabel('Comentario (opcional)',{exact:true}).fill(comment);
    await clickWrite(page,page.getByRole('button',{name:'Calificar cita',exact:true}),'POST',`citas/${appointmentId}/calificacion/`,201);
    await expect(page.getByText('Calificada: 4 / 5',{exact:true})).toBeVisible();await page.reload();await expect(page.getByText(comment,{exact:false})).toBeVisible();
    expect((await api(page,'POST',`citas/${appointmentId}/calificacion/`,{puntuacion:5,comentario:'duplicada QA'})).status).toBe(409);
    const ratings=await get(page,'calificaciones/me/');expect(ratings.items).toHaveLength(1);expect(ratings.items[0]).toMatchObject({appointmentId,calificacion:{puntuacion:4,comentario:comment}});await capture(page,'08-calificacion');
  });
  await test.step('09 otro paciente no ve ni modifica la cita, seguimiento o receta',async()=>{
    await switchRole(page,'qa.patient.other','PACIENTE');
    expect((await api(page,'GET',`citas/${appointmentId}/`)).status).toBe(404);
    expect((await api(page,'POST',`citas/${appointmentId}/calificacion/`,{puntuacion:5,comentario:'ajena QA'})).status).toBe(404);
    const history=await get(page,'pacientes/me/seguimiento/');expect(history.items).toEqual([]);expect(history.treatments).toEqual([]);
    expect((await get(page,'recetas/me/')).items).toEqual([]);
    expect((await get(page,'calificaciones/me/')).items).toEqual([]);
  });
  await test.step('10 administrador verifica panel, reporte agregado y privacidad',async()=>{
    await switchRole(page,'qa.admin','ADMINISTRADOR');
    const dashboard=await get(page,'dashboard/');expect(dashboard.role).toBe('ADMINISTRADOR');expect(JSON.stringify(dashboard)).not.toContain(privateNote);
    await page.goto('/reportes');await expect(page.getByRole('heading',{name:'Costo final registrado de citas finalizadas'})).toBeVisible();await expect(page.locator('main')).toContainText('500.75');
    const report=await get(page,'reportes/resumen/');expect(report.item).toMatchObject({patients:2,physiotherapists:1,services:1,appointments:1,totalFinalCompletedCents:50075,completedWithoutFinalCost:0,ratingsCount:1,averageRating:4,statusCounts:{PROGRAMADA:0,CONFIRMADA:0,EN_PROCESO:0,FINALIZADA:1,CANCELADA:0}});
    expect(JSON.stringify(report)).not.toContain(privateNote);await expect(page.locator('main')).not.toContainText(privateNote);await capture(page,'10-reporte');
  });
});
