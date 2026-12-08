import {test,expect,login,api} from './fixtures.js';
test('A01 credenciales incorrectas rechazadas en React y Django',async({page})=>{
  const r=await login(page,'qa.admin','QA-invalid-not-a-credential');
  expect(r.status()).toBe(401);
  await expect(page.getByRole('alert')).toContainText('incorrectos');
  await expect(page).toHaveURL('/login');
});
for(const user of ['qa.admin','qa.super']) test(`A02 login real y persistencia ${user}`,async({page})=>{
  const r=await login(page,user);expect(r.status()).toBe(200);
  await expect(page).toHaveURL('/panel/administrador');
  await page.reload();
  await expect(page.locator('.dashboard-metric').first()).toBeVisible();
  const me=await api(page,'GET','auth/me/');expect(me.body.user.role).toBe('ADMINISTRADOR');
  await page.screenshot({path:test.info().outputPath(`dashboard-${user}.png`),fullPage:true});
});
test('A03 dashboard y menú derivados de API real',async({admin:page})=>{
  await expect(page.locator('.dashboard-metric').first()).toBeVisible();
  const r=await api(page,'GET','dashboard/');expect(r.status).toBe(200);expect(r.body.mode).toBe('api');
  expect(r.body.metrics.find(m=>m.id==='total_pacientes').value).toBe(1);
  for(const label of ['Usuarios y roles','Pacientes','Fisioterapeutas','Servicios y precios','Citas','Notificaciones','Reportes']){
    await expect(page.getByRole('navigation').getByRole('link',{name:label,exact:false})).toBeVisible();
  }
  expect(JSON.stringify(r.body)).not.toContain('QA_PRIVATE_CLINICAL_SENTINEL');
});
test('I01 logout bloquea React y Django y persiste al recargar',async({admin:page})=>{
  await page.getByRole('button',{name:'Cerrar sesión',exact:true}).click();
  await expect(page).toHaveURL('/login');
  await page.goto('/usuarios');await expect(page).toHaveURL('/login');
  expect((await api(page,'GET','usuarios/')).status).toBe(401);
  await page.reload();await expect(page).toHaveURL('/login');
});
