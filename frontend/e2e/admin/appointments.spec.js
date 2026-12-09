import {test,expect,api,manifest,businessSnapshot} from './fixtures.js';
for(const [kind,query] of [['nombre','ÁngelaQA'],['nombre completo','ÁngelaQA López Prueba'],['servicio','QA Terapia base']]){
  test(`F búsqueda citas ${kind} [BUG-004]`,async({admin:page})=>{
    await page.goto('/citas');await page.getByLabel('Buscar nombre o servicio',{exact:true}).fill(query);
    const r=page.waitForResponse(r=>r.url().includes('/api/v1/citas/?'));
    await page.getByRole('button',{name:'Filtrar',exact:true}).click();expect((await r).status()).toBe(200);
    await expect(page.getByRole('row').filter({hasText:'ÁngelaQA López Prueba'})).toHaveCount(manifest.baseline.appointments);
  });
}
test('F listado filtros fecha estado detalle y agenda',async({admin:page})=>{
  await page.goto('/citas');await expect(page.locator('tbody tr')).toHaveCount(manifest.baseline.appointments);
  await page.getByLabel('Fecha',{exact:true}).fill(manifest.date);
  await page.getByLabel(/^Estado/).selectOption('PROGRAMADA');
  await page.getByRole('button',{name:'Filtrar',exact:true}).click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('link',{name:'Ver detalle',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Detalle de cita',exact:true})).toBeVisible();
  await expect(page.locator('main')).toContainText('450.25');
  await page.goto('/agenda');await page.getByRole('button',{name:'Día',exact:true}).click();await page.getByLabel('Consultar fecha',{exact:false}).fill(manifest.date);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.screenshot({path:test.info().outputPath('agenda.png'),fullPage:true});
});
test('F reserva React confirmación reprogramación cancelación persistente',async({admin:page})=>{
  await page.goto('/citas/nueva');
  await page.getByLabel(/^Paciente/).selectOption(String(manifest.patient));
  await page.getByLabel(/^Fisioterapeuta/).selectOption(String(manifest.physio));
  await page.getByLabel(/^Servicio/).selectOption(String(manifest.service));
  await page.getByLabel(/^Motivo de consulta/).selectOption(String(manifest.reason));
  await page.getByLabel('Fecha',{exact:true}).fill(manifest.date);
  await expect(page.getByLabel(/^Hora disponible/)).toBeEnabled();
  await page.getByLabel(/^Hora disponible/).selectOption('12:00');
  await page.getByRole('button',{name:'Agendar cita',exact:true}).click();
  await expect(page).toHaveURL(/\/citas\/\d+$/);
  const url=new URL(page.url()).pathname;
  expect((await api(page,'GET',url.slice(1)+'/')).body.item.status).toBe('PROGRAMADA');
  await page.getByRole('button',{name:'Confirmar cita',exact:true}).click();
  await expect(page).toHaveURL('/citas');await page.goto(url);
  expect((await api(page,'GET',url.slice(1)+'/')).body.item.status).toBe('CONFIRMADA');
  await page.getByRole('link',{name:'Reprogramar',exact:true}).click();
  await expect(page.getByLabel(/^Hora disponible/)).toBeEnabled();
  await page.getByLabel(/^Hora disponible/).selectOption('13:00');
  await page.getByRole('button',{name:'Guardar nueva fecha',exact:true}).click();
  await expect(page).toHaveURL(url);await page.reload();
  const updated=(await api(page,'GET',url.slice(1)+'/')).body.item;
  expect(updated.time).toBe('13:00');expect(updated.status).toBe('PROGRAMADA');
  page.once('dialog',d=>d.accept());
  await page.getByRole('button',{name:'Cancelar cita',exact:true}).click();
  await expect(page).toHaveURL('/citas');await page.goto(url);
  expect((await api(page,'GET',url.slice(1)+'/')).body.item.status).toBe('CANCELADA');
  await expect(page.getByRole('button',{name:'Confirmar cita',exact:true})).toHaveCount(0);
});
for(const [kind,time] of [['ocupado','10:00'],['fuera de jornada','07:00']]){
  test(`F reserva ${kind} rechazada por Django y excluida de React`,async({admin:page})=>{
    await page.goto('/citas/nueva');
    for(const [label,id] of [['Paciente',manifest.patient],['Fisioterapeuta',manifest.physio],['Servicio',manifest.service]]){
      await page.getByLabel(new RegExp('^'+label)).selectOption(String(id));
    }
    await page.getByLabel('Fecha',{exact:true}).fill(manifest.date);
    await expect(page.getByLabel(/^Hora disponible/)).toBeEnabled();
    await expect(page.getByLabel(/^Hora disponible/).locator(`option[value="${time}"]`)).toHaveCount(0);
    const before=businessSnapshot();
    const response=await api(page,'POST','citas/',{patientId:String(manifest.patient),physiotherapistId:String(manifest.physio),
      serviceId:String(manifest.service),motivo:String(manifest.reason),date:manifest.date,time});
    expect([400,409]).toContain(response.status);
    expect(response.body.error).toBeTruthy();
    expect(businessSnapshot()).toEqual(before);
  });
}
test('F administrador no inicia atención clínica vía transición directa',async({admin:page})=>{
  const r=await api(page,'PATCH',`citas/${manifest.appointments.CONFIRMADA}/estado/`,{estado:'EN_PROCESO'});
  // El endpoint vigente reserva estas transiciones al flujo Consulta y devuelve CONFLICT.
  expect(r.status).toBe(409);expect(r.body.error.code).toBe('CONFLICT');
  expect((await api(page,'GET',`citas/${manifest.appointments.CONFIRMADA}/`)).body.item.status).toBe('CONFIRMADA');
});
