import { test, expect, api, manifest, businessSnapshot } from './fixtures.js';

for(const [width,height] of [[1440,900],[390,844]]){
  test(`FIS-UI-01 ${width}x${height} panel fisioterapeuta sin overflow`, async ({physio:page}) => {
    await page.setViewportSize({width,height});
    await page.goto('/panel/fisioterapeuta');
    await expect(page.locator('main h1, main h2').first()).toBeVisible();
    const overflow = await page.evaluate(()=>{const el=document.documentElement; return {sw:el.scrollWidth,cw:el.clientWidth,sh:el.scrollHeight,ch:el.clientHeight};});
    expect(overflow.sw).toBeLessThanOrEqual(overflow.cw + 2);
    await page.screenshot({path:test.info().outputPath(`panel-${width}x${height}.png`),fullPage:true});
  });

  test(`FIS-UI-02 ${width}x${height} agenda/clinica/notificaciones navegables`, async ({physio:page}) => {
    await page.setViewportSize({width,height});
    for(const route of ['/agenda','/clinica','/notificaciones']){
      await page.goto(route);
      await expect(page.locator('main')).toBeVisible();
      const overflow = await page.evaluate(()=>{const el=document.documentElement; return el.scrollWidth - el.clientWidth;});
      expect(overflow).toBeLessThanOrEqual(2);
    }
  });
}

test('FIS-UI-03 móvil menú y navegación básica', async ({physio:page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/panel/fisioterapeuta');
  const menu = page.getByRole('button',{name:/Abrir menú|Cerrar menú|Menú/i}).first();
  if(await menu.isVisible().catch(()=>false)){
    await menu.click();
    await expect(page.locator('nav')).toBeVisible();
  }
  await page.goto('/agenda');
  await expect(page).toHaveURL('/agenda');
});
