import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, openSync, closeSync, existsSync } from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { randomBytes, randomUUID } from 'node:crypto';
import { root,frontend,python,qaDocs,pointer,modules,writeJSON,readJSON } from './paths.mjs';
const args=process.argv.slice(2);
const requested=args[0]?.replace(/\.spec\.js$/,'');
if(requested&&!modules.includes(requested))throw Error(`Módulo desconocido. Opciones: ${modules.join(', ')}`);
const extra=requested?args.slice(1):[];
if(extra.some(a=>/^--(?:config|project|reporter|output|workers|shard)/.test(a)))throw Error('No se permite alterar aislamiento/configuración mediante CLI');
const selected=requested?[requested]:modules;
for(const port of [8017,5187])await new Promise((resolve,reject)=>{
  const s=net.createServer();s.once('error',()=>reject(Error(`Puerto ${port} ocupado; servidor ajeno conservado`)));
  s.listen(port,'127.0.0.1',()=>s.close(resolve));
});
const id=`${new Date().toISOString().replace(/[:.]/g,'-')}-${randomUUID().slice(0,8)}`;
const directory=path.join(process.env.LOCALAPPDATA,'Temp','opencode',`fisio-admin-e2e-${id}`);
mkdirSync(directory,{recursive:true});
const registryFile=path.join(directory,'registry.json');
const reference=spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).stdout.trim();
const registry={schema:2,id,directory,reference,createdAt:new Date().toISOString(),scope:requested??'all',
  status:'running',plan:[],runs:[],infrastructureErrors:[]};
writeJSON(registryFile,registry);writeJSON(pointer,{id,registry:registryFile});
// No se heredan FISIO_*, DJANGO_*, credenciales ni variables VITE del entorno habitual.
const systemKeys=['PATH','SystemRoot','WINDIR','COMSPEC','PATHEXT','USERPROFILE','LOCALAPPDATA','APPDATA','TEMP','TMP','ProgramFiles','ProgramFiles(x86)','SystemDrive'];
const system=Object.fromEntries(Object.entries(process.env).filter(([k])=>systemKeys.some(x=>x.toLowerCase()===k.toLowerCase())));
const invoke=(command,parameters,env,options={})=>spawnSync(command,parameters,{cwd:frontend,env,encoding:'utf8',...options});
function makeRun(module){
  const runDir=path.join(directory,module);
  mkdirSync(path.join(runDir,'private'),{recursive:true});writeFileSync(path.join(runDir,'QA_ONLY'),'FISIO_ADMIN_E2E');
  return {module,directory:runDir,campaignId:id,status:'pending',selectedIds:[],infrastructureErrors:[]};
}
function environment(run){
  return {...system,QA_ADMIN_RUN_DIR:run.directory,QA_ADMIN_CAMPAIGN_ID:id,
    QA_ADMIN_PASSWORD:randomBytes(24).toString('base64url')+'!a9',QA_ADMIN_DJANGO_KEY:randomBytes(48).toString('hex'),
    DJANGO_SETTINGS_MODULE:'qa_settings',PYTHONPATH:`${path.join(frontend,'e2e','admin')};${root}`,
    PYTHONDONTWRITEBYTECODE:'1',PYTHONIOENCODING:'utf-8',VITE_AUTH_MODE:'api',
    QA_ADMIN_INVENTORY:path.join(run.directory,'private','selected.json'),
    QA_ADMIN_EVENTS:path.join(run.directory,'private','events.jsonl'),
    QA_ADMIN_SECRETS:path.join(run.directory,'private','secrets.jsonl'),
    QA_ADMIN_SCREENSHOTS:path.join(run.directory,'private','screenshots.jsonl')};
}
function prepare(run,env){
  const p=invoke(python,['e2e/admin/prepare.py'],env);
  writeFileSync(path.join(run.directory,'private','prepare.log'),(p.stdout??'')+(p.stderr??''));
  if(p.status!==0)throw Error('Preparación QA fallida; detalles permanecen en TEMP privado');
  writeFileSync(env.QA_ADMIN_SECRETS,[env.QA_ADMIN_PASSWORD,env.QA_ADMIN_DJANGO_KEY].map(v=>JSON.stringify(v)).join('\n')+'\n');
}
function inventory(run,env,selection=[]){
  const r=invoke(process.execPath,['node_modules/@playwright/test/cli.js','test','--config=playwright.admin.config.js',
    '--list','--reporter=./e2e/admin/registry-reporter.mjs',...selection],env);
  if(r.status!==0)throw Error('No se pudo enumerar el plan Playwright');
  return readJSON(env.QA_ADMIN_INVENTORY);
}
const planner=makeRun('inventory');
try{
  const env=environment(planner);prepare(planner,env);
  registry.plan=inventory(planner,env); // Incluye TODOS los casos obligatorios, aun en ejecución parcial.
  if(!registry.plan.length)throw Error('Plan obligatorio vacío');
  writeJSON(registryFile,registry);
  for(const module of selected){
    const run=makeRun(module),env=environment(run);
    registry.runs.push(run);writeJSON(registryFile,registry);
    let servers=[],fds=[];
    try{
      prepare(run,env);
      run.selectedIds=inventory(run,env,[`${module}.spec.js`,...extra]).map(t=>t.id);
      if(!run.selectedIds.length)throw Error('Selección sin casos');
      const log=name=>{const fd=openSync(path.join(run.directory,'private',name),'w');fds.push(fd);return fd;};
      servers=[
        spawn(python,['-m','django','runserver','127.0.0.1:8017','--noreload'],{cwd:root,env,stdio:['ignore',log('django.log'),log('django-errors.log')]}),
        spawn(process.execPath,['e2e/admin/vite.qa.mjs'],{cwd:frontend,env,stdio:['ignore',log('vite.log'),log('vite-errors.log')]})
      ];
      for(const url of ['http://127.0.0.1:8017/api/v1/auth/csrf/','http://127.0.0.1:5187/login']){
        const deadline=Date.now()+30000;
        while(true){
          try{if((await fetch(url)).ok)break;}catch{}
          if(Date.now()>deadline)throw Error('Servidor QA no disponible');
          await new Promise(r=>setTimeout(r,200)); // Solo readiness de procesos.
        }
      }
      run.status='running';writeJSON(registryFile,registry);
      console.log(`[${module}] ejecutando ${run.selectedIds.length} casos; corrida ${id}`);
      const child=spawn(process.execPath,['node_modules/@playwright/test/cli.js','test','--config=playwright.admin.config.js',
        `${module}.spec.js`,...extra],{cwd:frontend,env,stdio:['ignore',log('execution.log'),log('execution-errors.log')]});
      run.exitCode=await new Promise(r=>child.once('exit',r));
      run.status=run.exitCode===null?'interrupted':'completed';
    }catch(error){
      run.status='blocked';run.blockedReason=error.message;
      run.infrastructureErrors.push(error.message);
      if(!run.selectedIds.length)run.selectedIds=registry.plan.filter(t=>t.file===`${module}.spec.js`).map(t=>t.id);
    }finally{
      for(const server of servers){
        if(server.exitCode===null){const ended=new Promise(r=>server.once('exit',r));server.kill();await ended;}
      }
      for(const fd of fds)closeSync(fd);
      run.finishedAt=new Date().toISOString();
      // Los reportes originales permanecen privados. Únicamente se exporta el árbol saneado.
      const clean=invoke(python,['e2e/admin/sanitize_trace.py','--export-run',run.directory],env);
      run.sanitized=clean.status===0;
      if(!run.sanitized)run.infrastructureErrors.push('Saneamiento/exportación fallido; evidencia en cuarentena');
      writeJSON(registryFile,registry);
      console.log(`[${module}] ${run.status}; evidencia ${run.sanitized?'saneada':'en cuarentena'}`);
    }
  }
}catch(error){registry.infrastructureErrors.push(error.message);}
registry.status='completed';registry.finishedAt=new Date().toISOString();writeJSON(registryFile,registry);
console.log(`Registro de corrida: ${registryFile}`);
const consolidated=invoke(process.execPath,['e2e/admin/assemble.mjs','--registry',registryFile],system);
process.stdout.write(consolidated.stdout??'');process.stderr.write(consolidated.stderr??'');
process.exitCode=consolidated.status??1;
