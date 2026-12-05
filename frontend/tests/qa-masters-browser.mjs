// Native Node 26 / Edge CDP. Fictional data only; no dependency or functional edits.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'vite';
const output = path.join(process.env.TEMP, 'opencode', `fisio-masters-${Date.now()}`);
await mkdir(output, { recursive: true });
// In-memory test-server transform only: shallow facade permits fault wrappers
// while production createServices()/methods/store are left untouched on disk.
const server = await createServer({ plugins:[{name:'qa-masters-fault-facade',enforce:'pre',
  transform(code,id){if(id.replaceAll('\\','/').endsWith('/src/di/container.js'))
    return code.replace('export const services = createServices();','export const services = { ...createServices() };');}}],
  server: { host:'127.0.0.1', port:0 } }); await server.listen();
const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
const profile = path.join(output,'profile');
const edge = spawn('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{stdio:'ignore'});
const delay = ms => new Promise(r=>setTimeout(r,ms));
let ws, seq=0; const pending=new Map(), results=[], requests=[], errors=[];
async function bounded(fn, description) { for(let i=0;i<80;i++){try{const v=await fn();if(v)return v;}catch{} await delay(100);}throw Error(`Timeout ${description}`); }
function send(method,params={}) { const id=++seq;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(id);reject(Error(method));},10000);pending.set(id,{resolve:v=>{clearTimeout(timer);resolve(v);},reject});ws.send(JSON.stringify({id,method,params}));}); }
async function js(expression) { const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value; }
const wait=e=>bounded(()=>js(e),e);
const text=()=>js('document.body.innerText');
const click=s=>js(`document.querySelector(${JSON.stringify(s)}).click()`);
const button=s=>js(`Array.from(document.querySelectorAll('button')).find(e=>e.textContent.trim()===${JSON.stringify(s)}).click()`);
async function input(name,value) { await js(`(()=>{const e=document.querySelector('[name="${name}"]');const p=e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`); }
async function route(url) { await js(`history.pushState({},'',${JSON.stringify(url)});dispatchEvent(new PopStateEvent('popstate'))`); }
async function page(url,selector) { await route(url);await wait(`!!document.querySelector(${JSON.stringify(selector)})`); }
async function login(username) { if(await js("location.pathname!=='/login'")){await button('Cerrar sesión');await wait("location.pathname==='/login'");} await input('username',username);await input('password','Demo123!');await click('button[type=submit]');await wait("!!document.querySelector('.dashboard-metric')"); }
async function check(name,fn){try{await fn();results.push({name,pass:true});console.log('PASS '+name);}catch(e){const diagnostic=await js("({path:location.pathname,active:document.activeElement.outerHTML,focus:document.hasFocus(),visibility:document.visibilityState,summary:document.querySelector('.masters-error-summary')?.innerText})");results.push({name,pass:false,error:e.message,diagnostic});console.error('FAIL '+name+': '+e.message+' '+JSON.stringify(diagnostic));await shot('failure-'+results.length);}}
async function shot(name){const {data}=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(path.join(output,name+'.png'),Buffer.from(data,'base64'));}
async function fill(data){for(const [k,v] of Object.entries(data))await input(k,v);}
const account=(n)=>({nombre:`QA ${n}`,apellidos:'Ficticio',email:`qa.${n}@example.invalid`,username:`qa.${n}`,password1:'Zorro!972Luna',password2:'Zorro!972Luna'});
async function save(){await click('.masters-page button[type=submit]');await wait("location.pathname.match(/\\/(patient|physio|service)-/) && !location.pathname.endsWith('/editar') || !!document.querySelector('.masters-error-summary')");}
const ids={};
try {
  const port=await bounded(async()=>Number((await readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]),'own profile');
  const target=await bounded(async()=>(await(await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t=>t.type==='page'),'target');
  ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}if(m.method==='Network.requestWillBeSent')requests.push({url:m.params.request.url,type:m.params.type});if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
  await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:origin});await wait("location.pathname==='/login' && !!document.querySelector('form')");
  await login('admin.demo');
  // Local test-only service wrappers, restored immediately. No fixture/store edits.
  await js(`import('/src/di/container.js').then(m=>{window.qaServices=m.services;window.qaOriginals={...m.services}})`);
  for(const [family,key] of [['pacientes','patient'],['fisioterapeutas','physio'],['servicios','service']]){
    await check(`A ${family}: loading/list/search/no-results/latest/detail`,async()=>{
      await route('/'+family);await wait("document.body.innerText.includes('Cargando registros')");await wait("!!document.querySelector('.masters-table tbody tr')");
      const id=await js("document.querySelector('.masters-search input').id");
      await js(`(()=>{const e=document.getElementById(${JSON.stringify(id)});Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'imposible-qa');e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
      await click('.masters-search button[type=submit]');await wait("document.body.innerText.includes('Sin coincidencias')");
      await button('Limpiar');await wait("!!document.querySelector('.masters-table tbody tr')");
      await click('.masters-table a');await wait("!!document.querySelector('.masters-details')");assert.match(await text(),/Detalle de/);
      await shot(`desktop-${key}`);
    });
  }
  await check('A clinical excluded in UI and DTO; malicious payload POLICY_REQUIRED',async()=>{
    await page('/pacientes/patient-1','.masters-details');assert.equal(await js("document.querySelectorAll('[name=antecedentes_medicos]').length"),0);
    const r=await js(`qaServices.getPatient({id:'patient-1'}).then(r=>({keys:Object.keys(r.item)}))`);assert.ok(!r.keys.includes('antecedentes_medicos'));
    assert.equal(await js(`qaServices.updatePatient({id:'patient-1',data:{antecedentes_medicos:'ficticio'}}).then(()=>'',e=>e.code)`),'POLICY_REQUIRED');
  });
  await check('A patient form errors associated and first field focused; cancel no save',async()=>{
    await page('/pacientes/nuevo','[name=password1]');assert.match(await text(),/Alta simulada: no crea un acceso nuevo ni envía credenciales. No uses contraseñas reales./);
    await button('Guardar');await wait("document.activeElement.name==='nombre'");assert.ok(await js("document.querySelector('[name=nombre]').getAttribute('aria-describedby')"));
    assert.match(await text(),/No se pudo guardar/);await input('nombre','No guardar');await button('Cancelar sin guardar');await wait("!!document.querySelector('.masters-table')");
    assert.doesNotMatch(await text(),/No guardar/);
  });
  await check('browser create validators common/similar/numeric/min8/confirm/date and global duplicate',async()=>{
    await page('/pacientes/nuevo','[name=password1]');await fill(account('validation'));
    for(const password of ['password','qa.validation','١٢٣٤٥٦٧٨','Az!2']){
      await input('password1',password);await input('password2',password);await button('Guardar');
      await wait("document.querySelector('[name=password1]').getAttribute('aria-invalid')==='true'");
      // Focus is scheduled by requestAnimationFrame after validation render.
      await wait("document.activeElement.name==='password1'");
    }
    await input('password1','Zorro!972Luna');await input('password2','diferente');await button('Guardar');
    await wait("document.querySelector('[name=password2]').getAttribute('aria-invalid')==='true'");
    await input('password2','Zorro!972Luna');await input('fecha_nacimiento','2026-12-05');await button('Guardar');
    await wait("document.querySelector('[name=fecha_nacimiento]').getAttribute('aria-invalid')==='true'");
    await input('fecha_nacimiento','');await input('email',' ADMIN.DEMO@EXAMPLE.INVALID ');await button('Guardar');
    await wait("document.body.innerText.includes('Este correo ya está registrado.')");await wait("document.activeElement.name==='email'");
    await button('Cancelar sin guardar');await wait("!!document.querySelector('.masters-table')");
  });
  await check('A patient create double submit busy success, edit, deactivate without delete/reactivate',async()=>{
    await page('/pacientes/nuevo','[name=password1]');await fill(account('patient'));
    await js("document.querySelector('.masters-page form').requestSubmit();document.querySelector('.masters-page form').requestSubmit()");
    await wait("document.querySelector('.masters-page button[type=submit]')?.disabled===true");
    await wait("!!document.querySelector('.masters-details')");ids.patient=await js('location.pathname');
    assert.match(await text(),/Registro guardado correctamente/);assert.equal(await js("document.activeElement.getAttribute('role')"),'status');
    await page(ids.patient+'/editar','[name=nombre]');assert.equal(await js("!!document.querySelector('[name=password1]')"),false);
    await input('telefono','extensión QA');await button('Guardar');await wait("!!document.querySelector('.masters-details')");assert.match(await text(),/extensión QA/);
    await page(ids.patient+'/desactivar','.masters-page .ui-card, .masters-page button');await wait("document.body.innerText.includes('Confirmar desactivación')");
    await button('Confirmar desactivación');await wait("location.pathname==='/pacientes' && !!document.querySelector('.masters-table')");
    await page(ids.patient,'.masters-details');assert.match(await text(),/Inactivo/);assert.equal(await js("Array.from(document.querySelectorAll('button,a')).some(e=>/Reactivar|Eliminar/.test(e.textContent))"),false);
  });
  await check('A patient and professional with appointments cannot deactivate',async()=>{
    await page('/pacientes/patient-1/desactivar','.masters-page button');await wait("document.body.innerText.includes('Confirmar desactivación')");await button('Confirmar desactivación');
    await wait("document.body.innerText.includes('No se puede desactivar')");
    await page('/fisioterapeutas/physio-1','.masters-details');await button('Desactivar profesional');await button('Confirmar cambio');await wait("document.body.innerText.includes('No se puede desactivar')");
  });
  await check('A professional create edit deactivate/reactivate; explicit stale state conflict',async()=>{
    await page('/fisioterapeutas/nuevo','[name=password1]');await fill(account('physio'));await input('cedula_profesional','QA-CEDULA');await button('Guardar');await wait("!!document.querySelector('.masters-details')");ids.physio=await js('location.pathname');
    await page(ids.physio+'/editar','[name=especialidad]');await input('especialidad','QA especialidad');await button('Guardar');await wait("!!document.querySelector('.masters-details')");assert.match(await text(),/QA especialidad/);
    await button('Desactivar profesional');await button('Confirmar cambio');await wait("document.body.innerText.includes('Reactivar profesional')");
    const id=ids.physio.split('/').at(-1);assert.equal(await js(`qaServices.setPhysiotherapistActive({id:${JSON.stringify(id)},activo:false,expectedActive:true}).then(()=>'',e=>e.code)`),'CONFLICT');
    await button('Reactivar profesional');await button('Confirmar cambio');await wait("document.body.innerText.includes('Desactivar profesional')");
    // leave inactive to test filtering of the actual mutated catalog
    await button('Desactivar profesional');await button('Confirmar cambio');await wait("document.body.innerText.includes('Reactivar profesional')");
  });
  await check('A service exact cents/default60/edit blank preserves90/inactive',async()=>{
    await page('/servicios/nuevo','[name=precio_base]');await fill({nombre:'QA servicio',precio_base:'19.99'});await button('Guardar');await wait("!!document.querySelector('.masters-details')");ids.service=await js('location.pathname');assert.match(await text(),/19\.99/);assert.match(await text(),/60 minutos/);
    await page(ids.service+'/editar','[name=duracion_minutos]');await input('duracion_minutos','90');await button('Guardar');await wait("!!document.querySelector('.masters-details')");
    await page(ids.service+'/editar','[name=duracion_minutos]');await input('duracion_minutos','');await click('[name=activo]');await button('Guardar');await wait("!!document.querySelector('.masters-details')");assert.match(await text(),/90 minutos/);assert.match(await text(),/Inactivo/);
  });
  await check('local injection read error retry, empty and stale success/error discarded',async()=>{
    await js("qaServices.listServices=async()=>{throw Object.assign(new Error('QA lectura ficticia'),{code:'MOCK_ERROR'})}");
    await route('/servicios');await wait("document.body.innerText.includes('QA lectura ficticia')");
    await js("qaServices.listServices=qaOriginals.listServices");await button('Reintentar');await wait("!!document.querySelector('.masters-table')");
    await js("qaServices.listServices=async()=>({items:[],mode:'mock',referenceDate:'2026-12-04'})");
    await route('/pacientes');await route('/servicios');await wait("document.body.innerText.includes('Sin registros')");
    await js("qaServices.listServices=()=>new Promise((r,j)=>{window.qaOldReject=j})");await route('/pacientes');await route('/servicios');await wait("!!window.qaOldReject");
    await js("qaServices.listServices=qaOriginals.listServices");await route('/servicios/service-1');await wait("!!document.querySelector('.masters-details')");
    await js("qaOldReject(Object.assign(new Error('QA obsoleto'),{code:'MOCK_ERROR'}))");await delay(500);assert.doesNotMatch(await text(),/QA obsoleto/);
  });
  await check('local injection write error summary focus and retry real save',async()=>{
    await page('/servicios/nuevo','[name=precio_base]');await fill({nombre:'QA retry',precio_base:'0.01'});
    await js("qaServices.createService=async()=>{throw Object.assign(new Error('QA escritura ficticia'),{code:'MOCK_ERROR'})}");
    await button('Guardar');await wait("document.body.innerText.includes('QA escritura ficticia')");await wait("document.activeElement.classList.contains('masters-error-summary')");
    await js("qaServices.createService=qaOriginals.createService");await button('Guardar');await wait("!!document.querySelector('.masters-details')");
  });
  await check('local delayed search successful result cannot replace latest submitted query',async()=>{
    await js("qaServices.listServices=(i)=>i.buscar==='old-qa'?new Promise(r=>{window.qaOldResolve=r}):qaOriginals.listServices(i)");
    await page('/servicios','.masters-table');
    async function search(value){await js(`(()=>{const e=document.querySelector('.masters-search input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);await click('.masters-search button[type=submit]');}
    await search('old-qa');await wait("!!window.qaOldResolve");await search('QA retry');await wait("document.querySelectorAll('.masters-table tbody tr').length===1");
    await js("qaOldResolve({items:[],mode:'mock',referenceDate:'2026-12-04'})");await delay(500);
    assert.equal(await js("document.querySelectorAll('.masters-table tbody tr').length"),1);assert.match(await text(),/QA retry/);
    await js("qaServices.listServices=qaOriginals.listServices");
  });
  await check('logout during real mutation prevents commit and relogin retains earlier catalog changes',async()=>{
    await page('/servicios/nuevo','[name=precio_base]');await fill({nombre:'QA NO COMMIT',precio_base:'1.01'});await button('Guardar');await button('Cerrar sesión');await wait("location.pathname==='/login'");await delay(700);await login('admin.demo');
    await page('/servicios','.masters-table');assert.doesNotMatch(await text(),/QA NO COMMIT/);assert.match(await text(),/QA servicio/);
    await route('/panel/administrador');await wait("!!document.querySelector('.dashboard-metric')");assert.equal(await js("Array.from(document.querySelectorAll('.dashboard-metric')).find(e=>e.innerText.includes('Pacientes')).querySelector('.dashboard-metric-value').textContent"),'6');
  });
  await login('recepcion.demo');
  await check('R patient create/edit; clinical forbidden in payload and absent UI',async()=>{
    await page('/pacientes/nuevo','[name=password1]');await fill(account('reception'));await button('Guardar');await wait("!!document.querySelector('.masters-details')");
    const p=await js('location.pathname');await page(p+'/editar','[name=nombre]');await input('direccion','QA recepción');await button('Guardar');await wait("!!document.querySelector('.masters-details')");assert.match(await text(),/QA recepción/);assert.doesNotMatch(await text(),/Antecedentes médicos autorizados|Desactivar paciente/);
    assert.equal(await js("qaServices.updatePatient({id:'patient-1',data:{antecedentes_medicos:'x'}}).then(()=>'',e=>e.code)"),'FORBIDDEN');
  });
  for(const role of ['recepcion.demo','fisio.demo','paciente.demo']){
    if(role!=='recepcion.demo')await login(role);
    await check(`${role}: live active-only professional/service list search/detail and no management`,async()=>{
      for(const family of ['fisioterapeutas','servicios']){
        await page('/'+family,'.masters-table');assert.doesNotMatch(await text(),/QA physio|QA servicio/);
        assert.equal(await js("!!document.querySelector('.masters-link-button')"),false);
        await js("(()=>{const e=document.querySelector('.masters-search input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'imposible-qa');e.dispatchEvent(new Event('input',{bubbles:true}));})()");
        await click('.masters-search button[type=submit]');await wait("document.body.innerText.includes('Sin coincidencias')");await button('Limpiar');await wait("!!document.querySelector('.masters-table')");
        await click('.masters-table a');await wait("!!document.querySelector('.masters-details')");
        assert.equal(await js("!!document.querySelector('.masters-actions a[href$=\"/editar\"]')"),false);
        if(family==='fisioterapeutas' && role!=='fisio.demo')assert.doesNotMatch(await text(),/Correo|Teléfono/);
      }
      await route(ids.physio);await wait("document.body.innerText.includes('Registro no encontrado')");
      await route(ids.service);await wait("document.body.innerText.includes('Registro no encontrado')");
    });
    await check(`${role}: direct unauthorized write route denied`,async()=>{
      await route('/fisioterapeutas/nuevo');await wait("location.pathname==='/acceso-denegado'");assert.equal(await js("document.querySelectorAll('[name=password1]').length"),0);
      await route('/servicios/nuevo');await wait("location.pathname==='/acceso-denegado'");
    });
    if(role==='recepcion.demo')await check('R active schedule reference only, no slots/management/contact',async()=>{
      await page('/fisioterapeutas/physio-1/horarios','.masters-table');assert.match(await text(),/Jornadas de referencia; no indica turnos reservables. La disponibilidad de citas está fuera de alcance./);
      assert.equal(await js("document.querySelectorAll('.masters-table tbody tr').length"),2);assert.doesNotMatch(await text(),/Reservar|Guardar|Correo/);
    });
    if(role==='fisio.demo')await check('F related patient only and own professional contact only',async()=>{
      await page('/pacientes','.masters-table');assert.equal(await js("document.querySelectorAll('.masters-table tbody tr').length"),2);
      await page('/pacientes/patient-1','.masters-details');assert.match(await text(),/Antecedentes médicos autorizados/);
      await route('/pacientes/patient-3');await wait("document.body.innerText.includes('Registro no encontrado')");
      await page('/fisioterapeutas/physio-1','.masters-details');assert.match(await text(),/Correo/);
      await page('/fisioterapeutas/physio-2','.masters-details');assert.doesNotMatch(await text(),/Correo|Teléfono/);
    });
    if(role==='paciente.demo')await check('P own expediente only; direct foreign ID/no general list',async()=>{
      await page('/pacientes/patient-1','.masters-details');assert.match(await text(),/Antecedentes médicos autorizados/);
      await route('/pacientes/patient-2');await wait("document.body.innerText.includes('Registro no encontrado')");
      await route('/pacientes');await wait("location.pathname==='/acceso-denegado'");
    });
  }
  await check('masters 320px overflow/keyboard Escape/focus/reduced motion',async()=>{
    await send('Emulation.setDeviceMetricsOverride',{width:320,height:900,deviceScaleFactor:1,mobile:true});
    await page('/fisioterapeutas','.masters-table');assert.ok(await js('document.documentElement.scrollWidth<=innerWidth'));await shot('mobile-masters-320');
    await button('Abrir menú');await wait("!!document.activeElement.closest('nav')");
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await wait("document.activeElement.matches('.nav-menu-toggle')");
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});assert.ok(await js("Array.from(document.querySelectorAll('*')).every(e=>(parseFloat(getComputedStyle(e).animationDuration)||0)<=.01)"));
    await login('admin.demo');await page('/pacientes/nuevo','[name=password1]');assert.ok(await js('document.documentElement.scrollWidth<=innerWidth'));assert.ok(await js("Array.from(document.querySelectorAll('.masters-page input')).every(e=>e.labels.length===1)"));await shot('mobile-patient-form-320');
  });
  await check('reload resets store and session; zero storage/data API/runtime exceptions',async()=>{
    await send('Page.reload');await wait("location.pathname==='/login' && !!document.querySelector('form')");await login('admin.demo');await page('/pacientes','.masters-table');assert.equal(await js("document.querySelectorAll('.masters-table tbody tr').length"),5);
    assert.deepEqual(await js('[localStorage.length,sessionStorage.length,document.cookie]'),[0,0,'']);
    assert.deepEqual(requests.filter(r=>{const u=new URL(r.url);return ['Fetch','XHR'].includes(r.type)&&!u.pathname.startsWith('/src/')&&!u.pathname.startsWith('/node_modules/')&&!u.pathname.startsWith('/@');}),[]);
    assert.deepEqual(errors,[]);
  });
}catch(e){results.push({name:'harness',pass:false,error:e.stack});console.error(e);}
finally{
  await writeFile(path.join(output,'results.json'),JSON.stringify({results,requests,errors},null,2));
  console.log(`EVIDENCE ${output}\nTOTAL ${results.length} PASS ${results.filter(r=>r.pass).length} FAIL ${results.filter(r=>!r.pass).length}`);
  if(ws?.readyState===WebSocket.OPEN){try{await send('Browser.close');}catch{}ws.close();}if(edge.exitCode===null)edge.kill();await server.close();if(results.some(r=>!r.pass))process.exitCode=1;
}
