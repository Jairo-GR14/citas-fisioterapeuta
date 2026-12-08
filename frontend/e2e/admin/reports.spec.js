import {test,expect,api,manifest} from './fixtures.js';
test('H01 reportes: agregados conocidos y privacidad API/UI',async({admin:page})=>{
  await page.goto('/reportes');
  await expect(page.getByRole('heading',{name:'Promedio de calificación'})).toBeVisible();
  const r=await api(page,'GET','reportes/resumen/');expect(r.status).toBe(200);
  expect(r.body.item).toMatchObject(manifest.baseline);
  expect(r.body.item.statusCounts).toEqual(manifest.statusCounts);
  expect(r.body.item.ratingsCount).toBe(1);
  expect(JSON.stringify(r.body)).not.toMatch(/QA_PRIVATE|antecedentes|observaciones|diagnostico/);
  await expect(page.locator('main')).toContainText('445.00');
  await expect(page.locator('main')).toContainText('4.0 / 5');
  for(const label of ['Pacientes activos','Fisioterapeutas activos','Servicios activos']){
    await expect(page.locator('.ui-card').filter({has:page.getByRole('heading',{name:label,exact:true})})).toContainText('1');
  }
  await page.screenshot({path:test.info().outputPath('reportes.png'),fullPage:true});
});
