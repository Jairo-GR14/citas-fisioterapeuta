import {test,expect,api,manifest,businessSnapshot} from './fixtures.js';
for(const route of ['/panel/recepcionista','/panel/fisioterapeuta','/panel/paciente','/clinica',
  `/clinica/citas/${manifest.appointments.EN_PROCESO}`,'/mi-progreso','/mis-calificaciones',
  `/indicaciones/citas/${manifest.appointments.EN_PROCESO}`]){
  test(`I React deniega ruta ${route}`,async({admin:page})=>{
    await page.goto(route);await expect(page).toHaveURL('/acceso-denegado');
    await expect(page.getByRole('heading',{name:'Acceso denegado',exact:true})).toBeVisible();
    await expect(page.locator('main')).not.toContainText('QA_PRIVATE_CLINICAL_SENTINEL');
  });
}
const c=manifest.consultation,t=manifest.treatment;
for(const [method,route,data] of [
  ['PATCH',`consultas/${c}/valoracion/`,{valoracion_inicial:'Valoración ficticia completa',diagnostico:'Diagnóstico ficticio',
    informacion_atencion:'Información ficticia completa',observaciones:'Nota ficticia'}],
  ['POST',`consultas/${c}/tratamientos/`,manifest.validPayloads.treatment],
  ['PATCH',`tratamientos/${t}/`,{...manifest.validPayloads.treatment,expectedRevision:manifest.treatmentRevision}],
  ['POST',`consultas/${manifest.emptyConsultation}/progreso/`,manifest.validPayloads.progress],
  ['PATCH',`consultas/${c}/progreso/`,{...manifest.validPayloads.progress,expectedRevision:manifest.progressRevision}],
  ['POST',`recetas/consulta/${c}/`,manifest.validPayloads.recipe],
  ['GET','calificaciones/me/'],
  ['POST',`citas/${manifest.unratedAppointment}/calificacion/`,{puntuacion:5,comentario:'Calificación ficticia válida'}],
]){
  test(`I Django permisos ${method} ${route}`,async({admin:page})=>{
    const before=businessSnapshot();
    const r=await api(page,method,route,data);
    const after=businessSnapshot();
    expect.soft(after,'Todas las tablas de negocio permanecen intactas').toEqual(before);
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe('FORBIDDEN');
    expect(JSON.stringify(r.body)).not.toContain('QA_PRIVATE_CLINICAL_SENTINEL');
  });
}
test('I CSRF real rechaza escritura sin cabecera y no cambia estado',async({admin:page})=>{
  const before=businessSnapshot();
  const status=await page.evaluate(async id=>(await fetch(`/api/v1/servicios/${id}/estado/`,{
    method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({activo:false})})).status,manifest.service);
  expect(status).toBe(403);
  expect(businessSnapshot()).toEqual(before);
  expect((await api(page,'GET',`servicios/${manifest.service}/`)).body.item.activo).toBe(true);
});
test('I lectura de consulta administrativa no expone valoración privada',async({admin:page})=>{
  const r=await api(page,'GET',`consultas/${c}/`);
  expect(r.status).toBe(200);expect(r.body.item.clinicalNotesRestricted).toBe(true);
  expect(JSON.stringify(r.body)).not.toContain('QA_PRIVATE_CLINICAL_SENTINEL');
  for(const key of ['valoracionInicial','diagnostico','observaciones','informacionAtencion']){
    expect(r.body.item).not.toHaveProperty(key);
  }
});
test('I dashboard Django no permite identidad de otro rol',async({admin:page})=>{
  const own=await api(page,'GET','dashboard/');expect(own.body.role).toBe('ADMINISTRADOR');
  expect((await api(page,'GET','dashboard/?role=PACIENTE')).status).toBe(400);
});
