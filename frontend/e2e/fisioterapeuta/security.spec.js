import { test, expect, api, manifest, businessSnapshot } from './fixtures.js';

for(const route of ['/panel/administrador','/panel/recepcionista','/panel/paciente','/usuarios','/reportes','/mi-progreso','/mis-calificaciones','/mis-indicaciones','/servicios/nuevo','/pacientes/nuevo']){
  test(`FIS-SEC-UI ruta denegada ${route}`, async ({physio:page}) => {
    await page.goto(route);
    await expect(page).toHaveURL('/acceso-denegado');
    await expect(page.locator('body')).not.toContainText('QA_PRIVATE_CLINICAL_SENTINEL');
  });
}

test('FIS-SEC-01 API rechaza dashboard de otro rol/usuario no permitido', async ({physio:page}) => {
  const own = await api(page,'GET','dashboard/');
  expect(own.status).toBe(200);
  expect(own.body.role).toBe('FISIOTERAPEUTA');
  const other = await api(page,'GET','dashboard/?role=PACIENTE');
  expect([400,403]).toContain(other.status);
});

for(const [method,route,data] of [
  ['GET','usuarios/'],
  ['GET','reportes/resumen/'],
  ['POST','usuarios/',{username:'qa.security.fisio',first_name:'QA',last_name:'Control',email:'qa.security.fisio@example.invalid',telefono:'5550109998',rol:'ADMINISTRADOR',password:'Ficticio-QA-2026!x'}],
]){
  test(`FIS-SEC-02 permiso API ${method} ${route}`, async ({physio:page}) => {
    const before = businessSnapshot();
    const r = await api(page,method,route,data);
    expect(r.status).toBe(403);
    expect(businessSnapshot()).toEqual(before);
  });
}

test('FIS-SEC-03 CSRF real rechaza escritura sin token', async ({physio:page}) => {
  const before = businessSnapshot();
  const status = await page.evaluate(async (id)=>{
    const r = await fetch(`/api/v1/consultas/${id}/valoracion/`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({diagnostico:'x'})});
    return r.status;
  }, manifest.consultationId);
  expect(status).toBe(403);
  expect(businessSnapshot()).toEqual(before);
});

test('FIS-SEC-04 no acceso a consulta ajena', async ({physio:page}) => {
  const before = businessSnapshot();
  const r = await api(page,'PATCH',`consultas/${manifest.foreignConsultationId}/valoracion/`, manifest.validPayloads.assessment);
  expect([403,404]).toContain(r.status);
  expect(JSON.stringify(r.body)).not.toContain('QA_PRIVATE_OTHER_PATIENT');
  expect(businessSnapshot()).toEqual(before);
});

test('FIS-SEC-05 privacidad: respuestas no exponen sentinel clínico ajeno', async ({physio:page}) => {
  const paths = ['citas/','consultas/','notificaciones/','dashboard/'];
  for(const p of paths){
    const r = await api(page,'GET',p);
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).not.toContain('QA_PRIVATE_OTHER_PATIENT');
  }
});
