import {test,expect,api,newMaster,fillNamed,manifest} from './fixtures.js';

for(const [field,query] of [['nombre','ÁngelaQA'],['apellidos','López Prueba'],['nombre completo','ÁngelaQA López Prueba'],
  ['usuario','qa.patient'],['correo','qa.patient@example.invalid'],['teléfono','5550101234']]){
  test(`C búsqueda paciente por ${field} [BUG-002]`,async({admin:page})=>{
    await page.goto('/pacientes');
    await page.getByLabel('Buscar pacientes',{exact:true}).fill(query);
    const response=page.waitForResponse(r=>r.url().includes('/api/v1/pacientes/?'));
    await page.getByRole('button',{name:'Buscar',exact:true}).click();
    expect((await response).status()).toBe(200);
    await expect(page.getByRole('row',{name:/ÁngelaQA López Prueba/})).toBeVisible();
  });
}
for(const [family,tag] of [['pacientes','patientcrud'],['fisioterapeutas','physiocrud']]){
  test(`${family} alta detalle edición estado y persistencia`,async({admin:page})=>{
    const url=await newMaster(page,family,tag);
    await expect(page.getByRole('heading',{name:`QA ${tag} Prueba`,exact:true})).toBeVisible();
    await page.goto(url+'/editar');
    await page.locator('[name=telefono]').fill('5550998877');
    await page.getByRole('button',{name:'Guardar',exact:true}).click();
    await expect(page).toHaveURL(url);await page.reload();
    await expect(page.locator('.masters-details')).toContainText('5550998877');
    if(family==='pacientes'){
      await page.getByRole('link',{name:'Desactivar paciente',exact:true}).click();
      await page.getByRole('button',{name:'Confirmar desactivación',exact:true}).click();
      await expect(page).toHaveURL('/pacientes');await page.goto(url);
    }else{
      await page.getByRole('button',{name:'Desactivar profesional',exact:true}).click();
      await page.getByRole('button',{name:'Confirmar cambio',exact:true}).click();
    }
    await expect(page.getByRole('button',{name:/Reactivar/})).toBeVisible();
    await page.reload();
    await page.getByRole('button',{name:/Reactivar/}).click();
    await page.getByRole('button',{name:'Confirmar cambio',exact:true}).click();
    await expect(page.getByText('Estado actualizado correctamente.',{exact:true})).toBeVisible();
    expect((await api(page,'GET',url.slice(1)+'/')).body.item.activo).toBe(true);
  });
}
test('D búsqueda de fisioterapeutas',async({admin:page})=>{
  await page.goto('/fisioterapeutas');await page.getByLabel('Buscar fisioterapeutas',{exact:true}).fill('ElenaQA');
  await page.getByRole('button',{name:'Buscar',exact:true}).click();
  await expect(page.getByRole('row',{name:/ElenaQA Profesional/})).toBeVisible();
});
test('E servicios alta búsqueda detalle edición precio duración desactivar reactivar',async({admin:page})=>{
  await page.goto('/servicios/nuevo');
  await fillNamed(page,{nombre:'QA Servicio CRUD',descripcion:'Descripción ficticia',precio_base:'19.99',duracion_minutos:'45'});
  await page.getByRole('button',{name:'Guardar',exact:true}).click();
  await expect(page).toHaveURL(/\/servicios\/\d+$/);
  const url=new URL(page.url()).pathname;
  await page.goto('/servicios');await page.getByLabel('Buscar servicios',{exact:true}).fill('QA Servicio CRUD');
  await page.getByRole('button',{name:'Buscar',exact:true}).click();
  await expect(page.getByRole('row',{name:/QA Servicio CRUD/})).toBeVisible();
  await page.goto(url+'/editar');
  await fillNamed(page,{nombre:'QA Servicio editado',descripcion:'Texto editado',precio_base:'123.45',duracion_minutos:'90'});
  await page.getByRole('button',{name:'Guardar',exact:true}).click();await expect(page).toHaveURL(url);
  await page.reload();await expect(page.locator('.masters-details')).toContainText('123.45');
  await expect(page.locator('.masters-details')).toContainText('90 minutos');
  for(const action of ['Desactivar servicio','Reactivar servicio']){
    await page.getByRole('button',{name:action,exact:true}).click();
    await page.getByRole('button',{name:'Confirmar cambio',exact:true}).click();
    await expect(page.getByText('Estado actualizado correctamente.',{exact:true})).toBeVisible();
  }
  const item=(await api(page,'GET',url.slice(1)+'/')).body.item;
  expect(item).toMatchObject({nombre:'QA Servicio editado',descripcion:'Texto editado',precioBaseCents:12345,duracion_minutos:90,activo:true});
});
for(const value of ['0','-1','1.001','1000000']) test(`E precio inválido ${value} UI y Django`,async({admin:page})=>{
  await page.goto('/servicios/nuevo');await fillNamed(page,{nombre:'QA Inválido',precio_base:value});
  await page.getByRole('button',{name:'Guardar',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('No se pudo guardar');
  expect((await api(page,'POST','servicios/',{nombre:'QA Invalid '+value,precio_base:value})).status).toBe(400);
});
test('C paciente con citas no se puede desactivar',async({admin:page})=>{
  await page.goto(`/pacientes/${manifest.patient}/desactivar`);
  await page.getByRole('button',{name:'Confirmar desactivación',exact:true}).click();
  await expect(page.locator('main')).toContainText(/citas activas|citas.*futuras/i);
  expect((await api(page,'GET',`pacientes/${manifest.patient}/`)).body.item.activo).toBe(true);
});
