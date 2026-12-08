import {test,expect,api,login,manifest} from './fixtures.js';
test('G notificaciones contador leer una todas persistencia y aislamiento',async({admin:page})=>{
  await page.goto('/notificaciones');
  const before=await api(page,'GET','notificaciones/');expect(before.status).toBe(200);
  expect(before.body.unreadCount).toBeGreaterThanOrEqual(2);
  expect(before.body.items.some(n=>n.titulo==='QA AJENA')).toBe(false);
  await expect(page.getByRole('heading',{name:`Sin leer: ${before.body.unreadCount}`,exact:true})).toBeVisible();
  const own=page.getByRole('listitem').filter({hasText:'QA Aviso uno'});
  await own.getByRole('button',{name:'Marcar como leída',exact:true}).click();
  await expect(own.getByText('Leída',{exact:true})).toBeVisible();
  await page.reload();await expect(own.getByText('Leída',{exact:true})).toBeVisible();
  expect((await api(page,'POST',`notificaciones/${manifest.foreignNotification}/leer/`,{})).status).toBe(404);
  await page.getByRole('button',{name:'Marcar todas como leídas',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Sin leer: 0',exact:true})).toBeVisible();
  await page.reload();await expect(page.getByRole('heading',{name:'Sin leer: 0',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Cerrar sesión',exact:true}).click();await expect(page).toHaveURL('/login');
  expect((await login(page,'qa.admin.other')).status()).toBe(200);
  await page.goto('/notificaciones');
  await expect(page.getByText('QA AJENA',{exact:true})).toBeVisible();
  expect((await api(page,'GET','notificaciones/')).body.items.find(n=>n.titulo==='QA AJENA').leida).toBe(false);
  await expect(page.getByText('QA Aviso uno',{exact:true})).toHaveCount(0);
});
test('BUG-006 superusuario sin perfil: notificaciones deben ser utilizables como administrador',async({admin:page})=>{
  await page.getByRole('button',{name:'Cerrar sesión',exact:true}).click();await expect(page).toHaveURL('/login');
  expect((await login(page,'qa.super')).status()).toBe(200);
  await page.goto('/notificaciones');
  const response=await api(page,'GET','notificaciones/');
  await page.screenshot({path:test.info().outputPath('BUG-006.png'),fullPage:true});
  await test.info().attach('api-sanitized',{body:JSON.stringify(response),contentType:'application/json'});
  // Expectativa UX de la misión: superusuario con panel administrador no debe recibir un enlace inutilizable.
  expect(response.status).toBe(200);
  await expect(page.getByRole('heading',{name:/Sin leer:/})).toBeVisible();
});
