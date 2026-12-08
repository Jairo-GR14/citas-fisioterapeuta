import {test,expect} from './fixtures.js';
test('J geometría: controles de navegación y formularios sin superposición central',async({admin:page})=>{
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:width===390?844:900});
    for(const route of ['/pacientes/nuevo','/servicios/nuevo','/usuarios/nuevo']){
      await page.goto(route);await expect(page.locator('main form')).toBeVisible();
      const blocked=await page.locator('main input:not([type=hidden]), main button, main select, main textarea').evaluateAll(elements=>
        elements.filter(e=>{
          const r=e.getBoundingClientRect();
          if(!r.width||!r.height||r.top<0||r.bottom>innerHeight||r.right>innerWidth||r.left<0)return false;
          const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          return top && top!==e && !e.contains(top);
        }).map(e=>({tag:e.tagName,label:e.getAttribute('name')||e.textContent.slice(0,50)})));
      expect.soft(blocked,`${width} ${route}`).toEqual([]);
    }
  }
});
