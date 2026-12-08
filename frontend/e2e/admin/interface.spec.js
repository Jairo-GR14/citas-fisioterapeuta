import {test,expect} from './fixtures.js';
for(const [width,height] of [[1440,900],[390,844]]) for(const route of [
  '/panel/administrador','/usuarios','/pacientes','/fisioterapeutas','/servicios','/citas','/agenda','/notificaciones','/reportes',
  '/pacientes/nuevo','/servicios/nuevo']){
  test(`J ${width}x${height} ${route}: navegación captura overflow errores`,async({admin:page})=>{
    const errors=[],failed=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    page.on('response',r=>{if(r.url().includes('/api/v1/') && r.status()>=400)failed.push({path:new URL(r.url()).pathname,status:r.status()});});
    await page.setViewportSize({width,height});
    await page.goto(route);
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.getByText(/Cargando registros|Preparando la sesión|Consultando usuarios/)).toHaveCount(0);
    // Esperar explícitamente datos o formulario, no temporizadores arbitrarios.
    if(!route.endsWith('/nuevo')){
      await expect(page.locator('main table, main .completion-number, main .completion-records, main .appointments-day, main .dashboard-metric').first()).toBeVisible();
    }else await expect(page.locator('main form')).toBeVisible();
    await page.screenshot({path:test.info().outputPath(`pantalla-${width}.png`),fullPage:true});
    const geometry=await page.evaluate(()=>({viewport:innerWidth,width:document.documentElement.scrollWidth,
      overflowing:[...document.querySelectorAll('main *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1)
        .map(e=>({tag:e.tagName,class:e.className,right:Math.round(e.getBoundingClientRect().right)})).slice(0,20)}));
    await test.info().attach('geometry',{body:JSON.stringify(geometry,null,2),contentType:'application/json'});
    expect.soft(geometry.width).toBeLessThanOrEqual(geometry.viewport);
    await expect(page.locator('main')).not.toContainText(/Mi\?rcoles|S\?bado|edici\?n|desactivaci\?n|�/);
    if(width===390){
      await page.getByRole('button',{name:'Abrir menú',exact:true}).click();
      await expect(page.getByRole('navigation').getByRole('link',{name:'Mi panel',exact:false})).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('button',{name:'Abrir menú',exact:true})).toBeFocused();
    }
    expect.soft(errors).toEqual([]);expect.soft(failed).toEqual([]);
  });
}
