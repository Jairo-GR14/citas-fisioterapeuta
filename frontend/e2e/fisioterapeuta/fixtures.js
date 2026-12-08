import { test as base, expect } from '@playwright/test';
import { readFileSync,appendFileSync,existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { python,frontend } from './paths.mjs';

function loadManifest(){
  const file = path.join(process.env.QA_FISIO_RUN_DIR || '', 'manifest.json');
  if(!existsSync(file)) return { physioUsername: 'qa.physio', appointments: {}, validPayloads: {} };
  return JSON.parse(readFileSync(file,'utf8'));
}
export const manifest = loadManifest();
export { expect };
export async function login(page,username=manifest.physioUsername||'qa.physio',password=process.env.QA_FISIO_PASSWORD){
  await page.goto('/login');
  await page.locator('[name=username]').fill(username);await page.locator('[name=password]').fill(password);
  const response=page.waitForResponse(r=>r.url().endsWith('/auth/login/')&&r.request().method()==='POST');
  await page.getByRole('button',{name:/Iniciar sesión|Entrar/}).click();
  return response;
}
export async function api(page,method,route,data){
  return page.evaluate(async({method,route,data})=>{
    const token=(await(await fetch('/api/v1/auth/csrf/')).json()).csrfToken;
    const r=await fetch('/api/v1/'+route,{method,headers:{'Content-Type':'application/json','X-CSRFToken':token},
      ...(data!==undefined?{body:JSON.stringify(data)}:{})});
    return {status:r.status,body:await r.json()};
  },{method,route,data});
}
export function businessSnapshot(){
  const r=spawnSync(python,['e2e/fisioterapeuta/snapshot.py'],{cwd:frontend,env:process.env,encoding:'utf8'});
  if(r.status!==0)throw Error('Oráculo de integridad QA no disponible');
  return JSON.parse(r.stdout);
}
export const test=base.extend({
  evidenceGuard:[async({page,context},use,testInfo)=>{
    const known=new Set(),tasks=new Set(),network=[],errors=[];
    const remember=value=>{
      if(typeof value!=='string'||!value||known.has(value))return;
      known.add(value);appendFileSync(process.env.QA_FISIO_SECRETS,JSON.stringify(value)+'\n');
    };
    if(process.env.QA_FISIO_PASSWORD) remember(process.env.QA_FISIO_PASSWORD);
    if(process.env.QA_FISIO_DB_PASSWORD) remember(process.env.QA_FISIO_DB_PASSWORD);
    let guardFailure = false;
    const failGuard = () => {
      guardFailure = true;
      // Sin payloads ni secretos; el exportador rechaza todo el módulo.
      appendFileSync(path.join(process.env.QA_FISIO_RUN_DIR,'private','guard-failed'),'evidenceGuard incomplete\n');
    };
    const bounded = (operation, ms=2500) => {
      let timer;
      return Promise.race([Promise.resolve().then(operation),new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('evidenceGuard: operación excedió su límite')),ms);
      })]).finally(()=>clearTimeout(timer));
    };
    const pending=operation=>{
      const promise=bounded(operation).catch(()=>{failGuard();});
      tasks.add(promise);
      promise.finally(()=>tasks.delete(promise)).catch(()=>{});
    };
    const drain = async () => {
      try { await bounded(()=>Promise.allSettled([...tasks]),3500); }
      catch { failGuard(); }
      if(guardFailure) throw Error('evidenceGuard: captura incompleta; módulo en cuarentena');
    };
    const captureCookies = async () => {
      for(const cookie of await bounded(()=>context.cookies()))remember(cookie.value);
    };
    const captureHeaders=headers=>{
      for(const [name,value] of Object.entries(headers)){
        if(/^(cookie|set-cookie|authorization|proxy-authorization|x-csrftoken|x-csrf-token|x-api-key)$/i.test(name)){
          remember(value);
          if(/cookie/i.test(name))for(const part of value.split(/[;\n]/)){
            const pair=part.trim().match(/^(?:qa_fisio_session|sessionid|csrftoken)=([^;]+)/i);if(pair)remember(pair[1]);
          }
        }
      }
    };
    const secretsInObject=value=>{
      if(!value||typeof value!=='object')return;
      for(const [key,item] of Object.entries(value)){
        if(/password|csrf.?token|access.?token|refresh.?token|authorization|api.?key|secret/i.test(key))remember(item);
        else secretsInObject(item);
      }
    };
    const onRequest=request=>{
      try {
        captureHeaders(request.headers());
        try{secretsInObject(request.postDataJSON());}catch{}
        const url=new URL(request.url());
        for(const [key,value] of url.searchParams)if(/token|password|secret|key/i.test(key))remember(value);
      } catch { failGuard(); }
    };
    const onResponse=response=>{
      try {
        captureHeaders(response.headers());
        const pathname=new URL(response.url()).pathname;
        // La API de autenticación es la que emite/rota cookies y tokens.
        // No consultar allHeaders/cookies por cada fuente, CSS o navegación cancelada.
        if(['/api/v1/auth/csrf/','/api/v1/auth/login/','/api/v1/auth/logout/','/api/v1/auth/change-password/'].includes(pathname)) pending(async()=>{
          captureHeaders(await response.allHeaders());
          if(response.ok()&&['/api/v1/auth/csrf/','/api/v1/auth/login/'].includes(pathname))
            secretsInObject(await response.json());
        });
        if(pathname.startsWith('/api/v1/'))network.push({path:pathname,
          method:response.request().method(),status:response.status()});
      } catch { failGuard(); }
    };
    context.on('request',onRequest);context.on('response',onResponse);
    page.on('pageerror',e=>errors.push({type:'pageerror',message:e.message}));
    page.on('console',m=>{if(m.type()==='error')errors.push({type:'console',message:m.text()});});
    page.on('requestfailed',r=>network.push({path:new URL(r.url()).pathname,method:r.method(),failure:r.failure()?.errorText}));
    try { await bounded(()=>context.tracing.start({screenshots:false,snapshots:false,sources:false}),5000); }
    catch { failGuard(); throw Error('evidenceGuard: inicio de traza incompleto'); }
    const original=page.screenshot.bind(page);
    page.screenshot=async(options={})=>{
      await drain();
      await captureCookies();
      const visible=await page.locator('body').innerText({timeout:2500});
      if([...known].some(s=>s.length>=8&&visible.includes(s)))throw Error('Captura en cuarentena: secreto visible');
      const image=await original({...options,timeout:5000,mask:[page.locator('input, textarea, [data-qa-sensitive]'),...(options.mask??[])]});
      appendFileSync(process.env.QA_FISIO_SCREENSHOTS,JSON.stringify({
        sha256:createHash('sha256').update(image).digest('hex'),policy:'masked-inputs-no-visible-known-secrets',
        testId:testInfo.testId})+'\n');
      return image;
    };
    try{await use();}finally{
      // Desconectar antes de drenar; de otro modo nuevas peticiones alimentan la cola.
      context.off('request',onRequest);context.off('response',onResponse);
      try {
        await drain();
        await captureCookies();
        if(testInfo.status!==testInfo.expectedStatus){
          const screenshot=testInfo.outputPath('failure-masked.png');
          await page.screenshot({path:screenshot,fullPage:true});
          await testInfo.attach('failure-masked',{path:screenshot,contentType:'image/png'});
          const trace=testInfo.outputPath('trace.zip');
          await bounded(()=>context.tracing.stop({path:trace}),5000);
          await testInfo.attach('trace-actions',{path:trace,contentType:'application/zip'});
        }else await bounded(()=>context.tracing.stop(),5000);
        await testInfo.attach('api-sanitized',{body:JSON.stringify(network,null,2),contentType:'application/json'});
        await testInfo.attach('browser-errors',{body:JSON.stringify(errors,null,2),contentType:'application/json'});
      } catch {
        failGuard();
        throw Error('evidenceGuard: no se completó la captura/teardown; módulo en cuarentena');
      } finally { page.screenshot=original; }
    }
  },{auto:true}],
  physio:async({page,evidenceGuard},use)=>{
    expect((await login(page)).status()).toBe(200);
    await expect(page).toHaveURL('/panel/fisioterapeuta');
    await use(page);
  }
});
