import {test,expect,manifest,api} from './fixtures.js';
const url=`/fisioterapeutas/${manifest.physio}/horarios`;
test('BUG-001 confirmación de desactivación correctamente acentuada',async({admin:page})=>{
  await page.goto(url);await page.getByRole('button',{name:'Desactivar',exact:true}).first().click();
  await page.screenshot({path:test.info().outputPath('BUG-001.png'),fullPage:true});
  await expect(page.getByRole('button',{name:'Confirmar desactivación',exact:true})).toBeVisible();
});
test('BUG-003 cancelar edición correctamente acentuado',async({admin:page})=>{
  await page.goto(url);await page.getByRole('button',{name:'Editar',exact:true}).first().click();
  await page.screenshot({path:test.info().outputPath('BUG-003.png'),fullPage:true});
  await expect(page.getByRole('button',{name:'Cancelar edición',exact:true})).toBeVisible();
});
test('BUG-005 miércoles y sábado correctamente acentuados',async({admin:page})=>{
  await page.goto(url);
  await expect(page.getByLabel(/^Día/)).toBeVisible();
  await page.screenshot({path:test.info().outputPath('BUG-005.png'),fullPage:true});
  await expect(page.getByLabel(/^Día/).locator('option')).toHaveText(['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo']);
});
test('D horarios registrar editar desactivar persistencia',async({admin:page})=>{
  await page.goto(url);
  await page.getByLabel(/^Día/).selectOption('7');
  await page.getByLabel('Hora de inicio',{exact:true}).fill('19:00');
  await page.getByLabel('Hora de fin',{exact:true}).fill('20:00');
  await page.getByRole('button',{name:'Registrar horario',exact:true}).click();
  await expect(page.getByText('Horario registrado.',{exact:true})).toBeVisible();
  const row=page.getByRole('row').filter({hasText:'19:00'});
  await row.getByRole('button',{name:'Editar',exact:true}).click();
  await page.getByLabel('Hora de fin',{exact:true}).fill('21:00');
  await page.getByRole('button',{name:'Guardar cambios',exact:true}).click();
  await expect(page.getByText('Horario actualizado.',{exact:true})).toBeVisible();
  await page.reload();await expect(row).toContainText('21:00');
  await row.getByRole('button',{name:'Desactivar',exact:true}).click();
  // Selector por posición dentro de la fila, no se exige el texto corrupto para aprobar funcionalidad.
  await row.getByRole('button').last().click();
  await expect(page.getByText('Horario desactivado correctamente.',{exact:true})).toBeVisible();
  await expect(row).toHaveCount(0);
});
for(const [name,start,end,status] of [['invertido','17:00','08:00',400],['solapado','09:00','11:00',409]]){
  test(`D horario ${name} rechazado UI y Django`,async({admin:page})=>{
    await page.goto(url);await page.getByLabel(/^Día/).selectOption('1');
    await page.getByLabel('Hora de inicio',{exact:true}).fill(start);await page.getByLabel('Hora de fin',{exact:true}).fill(end);
    await page.getByRole('button',{name:'Registrar horario',exact:true}).click();await expect(page.getByRole('alert')).toBeVisible();
    expect((await api(page,'POST',`fisioterapeutas/${manifest.physio}/horarios/`,{dia_semana:1,hora_inicio:start,hora_fin:end,activo:true})).status).toBe(status);
  });
}
