// Dependency-free Edge CDP integration checks. Only public fictional demo data.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'vite';
import { createServices } from '../src/di/container.js';

const output = path.join(process.env.TEMP, 'opencode', `fisio-qa-${Date.now()}`);
await mkdir(output, { recursive: true });
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, });
await server.listen();
const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
const profile = path.join(output, 'profile');
let port;
const edge = spawn('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });
edge.on('error', (error) => console.error(error.message));
let ws, seq = 0;
const pending = new Map(), requests = [], errors = [], results = [];
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function bounded(fn, description, count = 100) {
  for (let n = 0; n < count; n++) {
    try { const value = await fn(); if (value) return value; } catch {}
    await delay(100);
  }
  throw new Error(`Timeout: ${description}`);
}
function send(method, params = {}) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout ${method}`)); }, 10000);
    pending.set(id, { resolve: (value) => { clearTimeout(timer); resolve(value); }, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function js(expression) {
  const response = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (response.exceptionDetails) throw new Error(JSON.stringify(response.exceptionDetails));
  return response.result.value;
}
const wait = (expression) => bounded(() => js(expression), expression);
const text = () => js('document.body.innerText');
const click = (selector) => js(`document.querySelector(${JSON.stringify(selector)}).click()`);
const button = (label) => js(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()===${JSON.stringify(label)}).click()`);
async function input(name, value) {
  await js(`(()=>{const e=document.querySelector('[name="${name}"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
}
async function route(url) {
  await js(`history.pushState({},'',${JSON.stringify(url)});dispatchEvent(new PopStateEvent('popstate'))`);
}
async function scenario(value) {
  await js(`(()=>{let s=document.querySelector('.dashboard-scenario select');s.value=${JSON.stringify(value)};s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
}
async function shot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(path.join(output, `${name}.png`), Buffer.from(data, 'base64'));
}
async function check(name, fn) {
  try { await fn(); results.push({ name, pass: true }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, pass: false, error: error.message }); console.error(`FAIL ${name}: ${error.message}`); }
}
try {
  port = await bounded(async () => Number((await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]), 'own Edge active port');
  const targets = await bounded(async () => {
    const r = await fetch(`http://127.0.0.1:${port}/json/list`);
    const t = await r.json(); return t.find((x) => x.type === 'page');
  }, 'Edge debugger');
  ws = new WebSocket(targets.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id); pending.delete(msg.id);
      msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result);
    }
    if (msg.method === 'Network.requestWillBeSent') requests.push({ url: msg.params.request.url, type: msg.params.type });
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails);
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${origin}/panel/administrador` });
  await wait("location.pathname==='/login' && !!document.querySelector('form')");
  await check('anonymous protected URL redirects to login', async () => assert.equal(await js('location.pathname'), '/login'));
  await check('empty login: both errors and first input focus', async () => {
    await click('button[type=submit]');
    await wait("document.querySelector('[name=username]').getAttribute('aria-invalid')==='true'");
    assert.match(await text(), /Ingresa tu usuario/); assert.match(await text(), /Ingresa tu contraseña/);
    assert.equal(await js('document.activeElement.name'), 'username');
  });
  await check('invalid credentials: generic error and summary focus', async () => {
    await input('username', 'admin.demo'); await input('password', 'wrong');
    await click('button[type=submit]');
    await wait("document.body.innerText.includes('Usuario o contraseña incorrectos')");
    assert.equal(await js("document.activeElement.getAttribute('role')"), 'alert');
  });
  await check('password visibility toggle and keyboard Tab', async () => {
    await button('Mostrar contraseña');
    assert.equal(await js("document.querySelector('[name=password]').type"), 'text');
    await button('Ocultar contraseña');
    await js("document.querySelector('[name=username]').focus()");
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    assert.equal(await js('document.activeElement.name'), 'password');
    assert.equal(await js("document.querySelector('[name=password]').type"), 'password');
  });
  const accounts = [
    ['admin.demo', 'administrador', [5,5,4,200000]],
    ['recepcion.demo', 'recepcionista', [4,5,5]],
    ['fisio.demo', 'fisioterapeuta', [2,2,2]],
    ['paciente.demo', 'paciente', [2,2]],
  ];
  for (const [username, slug, expected] of accounts) {
    const isolated = createServices({ sleep: async () => {} });
    await isolated.login({ username, password: 'Demo123!' });
    const snapshot = await isolated.getDashboard();
    await check(`${slug}: demo selection then login and exact metrics`, async () => {
      await js(`Array.from(document.querySelectorAll('.auth-account')).find(b=>b.textContent.includes(${JSON.stringify(username)})).click()`);
      assert.equal(await js('location.pathname'), '/login');
      assert.equal(await js("document.querySelector('[name=username]').value"), username);
      await click('button[type=submit]');
      await wait(`location.pathname==='/panel/${slug}' && document.querySelectorAll('.dashboard-metric').length>0`);
      assert.deepEqual(snapshot.metrics.map((m) => m.value), expected);
      const actual = await js("Array.from(document.querySelectorAll('.dashboard-metric')).map(e=>[e.querySelector('h2').textContent,e.querySelector('.dashboard-metric-value').textContent])");
      assert.deepEqual(actual, snapshot.metrics.map((m) => [m.label, m.format === 'currency' ? `${new Intl.NumberFormat('es-MX', { style:'currency',currency:'MXN', minimumFractionDigits:2 }).format(m.value/100)} MXN` : new Intl.NumberFormat('es-MX').format(m.value)]));
      assert.match(await text(), /Fecha de demostración/);
      await shot(`desktop-${slug}`);
    });
    await check(`${slug}: UI agenda equals scoped use case`, async () => {
      const times = await js("Array.from(document.querySelectorAll('tbody time')).map(t=>t.getAttribute('datetime'))");
      assert.deepEqual(times, snapshot.appointments.map((a) => `${a.date}T${a.time}`));
      const rows = await js("Array.from(document.querySelectorAll('tbody tr')).map(t=>t.innerText)");
      snapshot.appointments.forEach((a, i) => {
        assert.ok(rows[i].includes(a.serviceName));
        if (slug !== 'paciente') assert.ok(rows[i].includes(a.patientName));
        if (slug !== 'fisioterapeuta') assert.ok(rows[i].includes(a.physiotherapistName));
        if (slug === 'paciente') assert.equal(a.patientId, 'patient-1');
        if (slug === 'fisioterapeuta') assert.equal(a.physiotherapistId, 'physio-1');
      });
      if (snapshot.nextAppointment) {
        assert.equal(await js("document.querySelector('.dashboard-next time').getAttribute('datetime')"), `${snapshot.nextAppointment.date}T${snapshot.nextAppointment.time}`);
      }
      assert.deepEqual(await js('[localStorage.length,sessionStorage.length,document.cookie]'), [0,0,'']);
    });
    await check(`${slug}: 320px viewport contains document and agenda scroll region`, async () => {
      await send('Emulation.setDeviceMetricsOverride', { width:320,height:900,deviceScaleFactor:1,mobile:true });
      assert.ok(await js('document.documentElement.scrollWidth<=window.innerWidth'));
      assert.ok(await js("document.querySelector('.dashboard-table-scroll').scrollWidth>document.querySelector('.dashboard-table-scroll').clientWidth"));
      await shot(`mobile-${slug}-320`);
      await send('Emulation.setDeviceMetricsOverride', { width:1440,height:1000,deviceScaleFactor:1,mobile:false });
    });
    if (slug === 'paciente') {
      await check('scenarios empty/error/retry/default and rapid stale discard', async () => {
        await scenario('empty');
        await wait("document.querySelectorAll('.dashboard-metric-value').length===2 && Array.from(document.querySelectorAll('.dashboard-metric-value')).every(e=>e.textContent==='0')");
        assert.equal(await js('document.querySelectorAll("tbody tr").length'), 0);
        await button('Ver escenario con datos');
        await wait("document.querySelectorAll('tbody tr').length===2");
        await scenario('error');
        await wait("document.body.innerText.includes('No pudimos cargar el panel')");
        await button('Reintentar');
        await wait("document.body.innerText.includes('Cargando tu panel')");
        await wait("document.body.innerText.includes('No pudimos cargar el panel')");
        await scenario('default'); await scenario('empty'); await scenario('error'); await scenario('default');
        await wait("document.querySelectorAll('tbody tr').length===2");
        await delay(650);
        assert.doesNotMatch(await text(), /No pudimos cargar el panel/);
        assert.equal(await js("document.querySelector('select').value"), 'default');
      });
      await check('320px menu focus, Escape, close, horizontal containment', async () => {
        await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 900, deviceScaleFactor: 1, mobile: true });
        await button('Abrir menú');
        await wait("document.activeElement.closest('nav')!==null");
        assert.equal(await js("document.querySelector('.nav-menu-toggle').getAttribute('aria-expanded')"), 'true');
        await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
        await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
        await wait("document.activeElement.matches('.nav-menu-toggle')");
        assert.equal(await js("document.querySelector('.nav-menu-toggle').getAttribute('aria-expanded')"), 'false');
        assert.ok(await js('document.documentElement.scrollWidth<=window.innerWidth'), 'page horizontal overflow');
        await shot('mobile-paciente-320');
        await button('Abrir menú'); await button('Cerrar menú');
        assert.equal(await js("document.querySelector('.nav-menu-toggle').getAttribute('aria-expanded')"), 'false');
        await button('Abrir menú'); await click('nav a[href="/componentes"]');
        await wait("location.pathname==='/componentes' && document.querySelector('.nav-menu-toggle').getAttribute('aria-expanded')==='false'");
        // Navigation has both global route-start and layout-content focus effects.
        assert.ok(['navigation-content', 'navigation-route-start'].includes(await js('document.activeElement.id')));
        await route('/panel/paciente');
        await wait("document.querySelectorAll('.dashboard-metric').length===2");
      });
      await check('reduced motion media and computed animation', async () => {
        await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
        assert.equal(await js("matchMedia('(prefers-reduced-motion: reduce)').matches"), true);
        const durations = await js("Array.from(document.querySelectorAll('*')).map(e=>parseFloat(getComputedStyle(e).animationDuration)||0)");
        assert.ok(durations.every((d) => d <= 0.01));
        await send('Emulation.setEmulatedMedia', { features: [] });
      });
      await send('Emulation.setDeviceMetricsOverride', { width:1440,height:1000,deviceScaleFactor:1,mobile:false });
    }
    await check(`${slug}: foreign panel denied without reload`, async () => {
      await route(slug === 'administrador' ? '/panel/paciente' : '/panel/administrador');
      await wait("location.pathname==='/acceso-denegado'");
      assert.match(await text(), /Acceso denegado/);
      assert.equal(await js('document.querySelectorAll(".dashboard-metric").length'), 0);
      await js("document.querySelector('.nav-state a').click()");
      await wait("document.querySelectorAll('.dashboard-metric').length>0");
    });
    await check(`${slug}: logout then Back cannot restore dashboard`, async () => {
      await button('Cerrar sesión');
      await wait("location.pathname==='/login' && !!document.querySelector('form')");
      await js('history.back()');
      await delay(600);
      assert.equal(await js('document.querySelectorAll(".dashboard-metric").length'), 0);
      if (await js('location.pathname') !== '/login') await route('/login');
      await wait("!!document.querySelector('form')");
    });
  }
  await check('reload loses authenticated session', async () => {
    await js("document.querySelector('.auth-account').click()"); await click('button[type=submit]');
    await wait("document.querySelectorAll('.dashboard-metric').length>0");
    await send('Page.reload');
    await wait("location.pathname==='/login' && !!document.querySelector('form')");
    assert.equal(await js('document.querySelectorAll(".dashboard-metric").length'), 0);
  });
  await check('username trim, literal password and no minimum-eight rule in DOM', async () => {
    assert.equal(await js("document.querySelector('[name=username]').maxLength"), 150);
    assert.equal(await js("document.querySelector('[name=password]').hasAttribute('minlength')"), false);
    await input('username', ' admin.demo '); await input('password', ' Demo123! ');
    await click('button[type=submit]');
    await wait("document.body.innerText.includes('Usuario o contraseña incorrectos')");
    await input('password', 'Demo123!');
    await js("document.querySelector('button[type=submit]').focus()");
    await send('Input.dispatchKeyEvent', {type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r',unmodifiedText:'\r'});
    await send('Input.dispatchKeyEvent', {type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
    await wait("location.pathname==='/panel/administrador' && document.querySelectorAll('.dashboard-metric').length>0");
  });
  await check('logout during dashboard load cannot publish stale content', async () => {
    await scenario('empty');
    await wait("document.body.innerText.includes('Cargando tu panel')");
    await button('Cerrar sesión');
    await wait("location.pathname==='/login' && !!document.querySelector('form')");
    await delay(650);
    assert.equal(await js("document.querySelectorAll('.dashboard-metric').length"), 0);
    await send('Page.reload');
    await wait("location.pathname==='/login' && !!document.querySelector('form')");
  });
  await check('404 offers useful return link', async () => {
    await route('/qa-does-not-exist');
    await wait("document.body.innerText.includes('Página no encontrada')");
    assert.equal(await js("document.querySelector('.nav-state a').getAttribute('href')"), '/login');
    await click('.nav-state a'); await wait("!!document.querySelector('form')");
  });
  await check('320px login no page overflow and associated input labels', async () => {
    await send('Emulation.setDeviceMetricsOverride', { width:320,height:900,deviceScaleFactor:1,mobile:true });
    assert.ok(await js('document.documentElement.scrollWidth<=window.innerWidth'));
    assert.ok(await js("Array.from(document.querySelectorAll('input')).every(e=>e.labels.length===1)"));
    await shot('mobile-login-320');
  });
  await check('no credential storage or data HTTP/API calls or runtime errors', async () => {
    assert.deepEqual(await js('[localStorage.length,sessionStorage.length,document.cookie]'), [0,0,'']);
    const bad = requests.filter((r) => {
      const u = new URL(r.url);
      return !['data:','ws:'].includes(u.protocol) &&
        !(u.origin === origin && !['Fetch','XHR'].includes(r.type)) &&
        !(u.origin === origin && (u.pathname.startsWith('/node_modules/') || u.pathname.startsWith('/@'))) &&
        !['fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname);
    });
    assert.deepEqual(bad, []);
    assert.deepEqual(errors, []);
  });
} catch (error) {
  results.push({ name:'harness infrastructure', pass:false, error:error.stack });
  console.error(error);
} finally {
  await writeFile(path.join(output, 'results.json'), JSON.stringify({ results, requests, errors }, null, 2));
  console.log(`EVIDENCE ${output}`);
  console.log(`TOTAL ${results.length} PASS ${results.filter(r=>r.pass).length} FAIL ${results.filter(r=>!r.pass).length}`);
  if (ws?.readyState === WebSocket.OPEN) { try { await send('Browser.close'); } catch {} ws.close(); }
  if (edge.exitCode === null) edge.kill();
  await server.close();
  if (results.some((r)=>!r.pass)) process.exitCode = 1;
}
