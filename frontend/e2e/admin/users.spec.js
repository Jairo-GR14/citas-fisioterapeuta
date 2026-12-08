import {test,expect,api} from './fixtures.js';
test('B usuarios listar buscar crear detalle editar desactivar reactivar',async({admin:page})=>{
  await page.goto('/usuarios');await page.getByRole('searchbox').fill('qa.admin.other');
  await expect(page.getByRole('row',{name:/qa.admin.other/})).toBeVisible();
  await page.getByRole('link',{name:'Crear usuario',exact:true}).click();
  for(const [label,value] of [['Nombre de usuario','qa.created'],['Contraseña inicial',process.env.QA_ADMIN_PASSWORD],
    ['Nombre(s)','UsuarioQA'],['Apellidos','Ficticio'],['Correo electrónico','qa.created@example.invalid']]){
    await page.getByLabel(label,{exact:false}).fill(value);
  }
  await page.getByLabel(/^Rol/).selectOption('ADMINISTRADOR');
  await page.getByRole('button',{name:'Crear usuario en Django',exact:true}).click();
  await expect(page).toHaveURL(/\/usuarios\/\d+$/);
  const url=new URL(page.url()).pathname;
  await page.getByLabel('Teléfono (opcional)',{exact:true}).fill('5550112233');
  await page.getByRole('button',{name:'Guardar cambios',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Cambios guardados');
  await page.reload();await expect(page.getByLabel('Teléfono (opcional)',{exact:true})).toHaveValue('5550112233');
  for(const label of ['Desactivar cuenta','Activar cuenta']){
    await page.getByRole('button',{name:label,exact:true}).click();
    await page.getByRole('button',{name:'Confirmar cambio',exact:true}).click();
    await expect(page.getByRole('status')).toContainText(label==='Activar cuenta'?'Cuenta activada':'Cuenta desactivada');
  }
  expect((await api(page,'GET',url.slice(1)+'/')).body.user.activo).toBe(true);
});
