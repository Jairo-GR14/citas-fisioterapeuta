import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { services } from '../../di/container.js';
import { useAuth } from '../auth/AuthProvider.jsx';
import { Alert, Button, Card, PageState } from '../../shared/ui/index.js';
import { TREATMENT_FIELDS, PROGRESS_FIELDS } from '../../infrastructure/api/followup-repository.js';
import { RECIPE_FIELDS } from '../../infrastructure/api/recipes-repository.js';
import './clinical.css';

const assessment = {valoracionInicial:'Valoración inicial', diagnostico:'Diagnóstico', informacionAtencion:'Información de atención', observaciones:'Observaciones'};
const recipeLabels = {indicaciones:'Indicaciones', ejercicios:'Ejercicios', repeticiones:'Repeticiones', frecuencia:'Frecuencia', duracion:'Duración', recomendaciones:'Recomendaciones', restricciones:'Restricciones'};
const money = cents => (cents / 100).toFixed(2);
function useResource(load, key) {
  const {session} = useAuth();
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState(null);
  useEffect(() => {
    let live = true;
    setState(null);
    Promise.resolve().then(load).then(data => {if(live) setState({key, session, revision, data});}, error => {if(live) setState({key, session, revision, error});});
    return () => {live = false;};
  }, [key, session, revision]);
  return {state:state?.key === key && state?.session === session && state?.revision === revision ? state : null, reload:() => setRevision(v => v+1)};
}
function ErrorBox({error}) { return error ? <Alert tone="error">{error.message}{Object.entries(error.fieldErrors ?? {}).map(([k,v]) => <p key={k}>{k}: {v}</p>)}</Alert> : null; }
function Resource({resource, children}) {
  if (!resource.state) return <PageState kind="loading"/>;
  if (resource.state.error) return <><ErrorBox error={resource.state.error}/><Button onClick={resource.reload}>Reintentar</Button></>;
  return children(resource.state.data);
}
async function consultationForAppointment(appointmentId) {
  const {items} = await services.listConsultations();
  const match = items.find(item => item.appointmentId === appointmentId);
  if (!match) throw new Error('No hay una consulta accesible para esta cita.');
  const {item} = await services.getConsultation({id:match.id});
  if (item.appointmentId !== appointmentId || item.clinicalNotesRestricted) throw new Error('Consulta no disponible.');
  return item;
}
export function ApiClinicalList() {
  const [search, setSearch] = useState('');
  const resource = useResource(() => services.listConsultations({buscar:search}), search);
  return <section className="clinical-page"><h1>Atención clínica</h1><Link to="/citas">Citas asignadas</Link><label className="clinical-field">Buscar<input value={search} onChange={e=>setSearch(e.target.value)}/></label><Resource resource={resource}>{({items}) => items.length ? <Card><ul className="clinical-record-list">{items.map(item=><li key={item.id}><div>{item.patientName} · {item.serviceName}<p>{item.date} · {item.status}</p></div><Link to={`/clinica/citas/${item.appointmentId}`}>Abrir consulta</Link></li>)}</ul></Card> : <PageState kind="empty" title="Sin consultas"/>}</Resource></section>;
}
function AssessmentEditor({item, reload}) {
  const [values,setValues] = useState(()=>Object.fromEntries(Object.keys(assessment).map(k=>[k,item[k]??''])));
  const [cost,setCost] = useState(money(item.finalCostCents ?? item.estimatedCostCents));
  const [busy,setBusy] = useState(false); const lock=useRef(false); const [error,setError]=useState(null);
  const editable=item.status==='EN_PROCESO' && item.consultationStatus==='EN_PROCESO' && !item.clinicalNotesRestricted;
  async function perform(action) { if(lock.current)return; lock.current=true; setBusy(true);setError(null);try{await action();reload();}catch(e){setError(e);}finally{lock.current=false;setBusy(false);} }
  const dirty=Object.keys(assessment).some(k=>values[k] !== (item[k]??''));
  return <Card><h2>Valoración clínica</h2><form className="clinical-form" onSubmit={e=>{e.preventDefault();perform(()=>services.saveAssessment({id:item.id,data:values}));}}>{Object.entries(assessment).map(([k,label])=><label className="clinical-field" key={k}>{label}<textarea readOnly={!editable} disabled={busy} value={values[k]} onChange={e=>setValues(v=>({...v,[k]:e.target.value}))}/></label>)}{editable&&<Button type="submit" disabled={busy||!dirty}>Guardar valoración</Button>}</form>
  <ErrorBox error={error}/>{editable&&<form className="clinical-form" onSubmit={e=>{e.preventDefault();if(!/^\d+(\.\d{1,2})?$/.test(cost))return setError(new Error('Indica un importe válido con hasta dos decimales.'));const [a,b='']=cost.split('.');const cents=Number(a)*100+Number(b.padEnd(2,'0'));if(!Number.isSafeInteger(cents))return setError(new Error('Importe inválido.'));if(window.confirm('¿Finalizar esta atención?'))perform(()=>services.finishConsultation({id:item.id,finalCostCents:cents}));}}><label className="clinical-field">Costo final (MXN)<input required inputMode="decimal" value={cost} disabled={busy} onChange={e=>setCost(e.target.value)}/></label><Button type="submit" disabled={busy||dirty}>Finalizar atención</Button>{dirty&&<p>Guarda la valoración antes de finalizar.</p>}</form>}{!editable&&item.finalCostCents!==null&&<p>Costo final: ${money(item.finalCostCents)} MXN</p>}</Card>;
}
export function ApiClinicalCase(){const {appointmentId}=useParams();const resource=useResource(()=>consultationForAppointment(appointmentId),appointmentId);return <section className="clinical-page"><h1>Consulta y valoración</h1><div className="clinical-actions"><Link to="/clinica">Volver a consultas</Link><Link to={`/citas/${appointmentId}`}>Detalle de cita</Link></div><Resource resource={resource}>{item=><><Card><h2>{item.patientName}</h2><p>{item.serviceName} · {item.date} · {item.status}</p><Link to={`/indicaciones/citas/${appointmentId}`}>Indicaciones y recetas</Link></Card><AssessmentEditor key={`${item.id}-${item.updatedAt}`} item={item} reload={resource.reload}/><ApiCaseFollowup key={item.id} consultation={item}/></>}</Resource></section>}
function RecipeList({items,onSelect}){return items.length?<ul className="clinical-record-list">{items.map(item=><li key={item.id}><div><strong>Receta {item.id}</strong><dl className="clinical-detail-list">{RECIPE_FIELDS.map(k=><div key={k}><dt>{recipeLabels[k]}</dt><dd>{item[k]||'—'}</dd></div>)}</dl></div>{onSelect&&<Button onClick={()=>onSelect(item)}>Editar</Button>}</li>)}</ul>:<p>No hay recetas registradas.</p>}
function RecipeEditor({consultation,items,reload}){const [selected,setSelected]=useState(null);const [values,setValues]=useState(()=>Object.fromEntries(RECIPE_FIELDS.map(k=>[k,''])));const [busy,setBusy]=useState(false);const [error,setError]=useState(null);const lock=useRef(false);const editable=consultation.status==='EN_PROCESO'&&consultation.consultationStatus==='EN_PROCESO';function select(item){setSelected(item);setValues(Object.fromEntries(RECIPE_FIELDS.map(k=>[k,item?.[k]??''])));setError(null);}async function save(e){e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setError(null);try{if(selected)await services.updateRecipe({id:selected.id,version:selected.fecha_actualizacion,data:values});else await services.createRecipe({consultationId:consultation.id,data:values});select(null);reload();}catch(err){setError(err);}finally{lock.current=false;setBusy(false);}}return <Card><RecipeList items={items} onSelect={editable&&!busy?select:undefined}/>{editable&&<form className="clinical-form" onSubmit={save}><h2>{selected?'Editar receta':'Nueva receta'}</h2>{RECIPE_FIELDS.map(k=><label key={k} className="clinical-field">{recipeLabels[k]}<textarea required={k==='indicaciones'} maxLength={['repeticiones','frecuencia','duracion'].includes(k)?100:undefined} value={values[k]} disabled={busy} onChange={e=>setValues(v=>({...v,[k]:e.target.value}))}/></label>)}<ErrorBox error={error}/>{error?.code==='CONFLICT'&&<Button type="button" onClick={()=>{select(null);reload();}}>Recargar recetas y revisar cambios</Button>}<Button type="submit" disabled={busy||error?.code==='CONFLICT'}>Guardar receta</Button>{selected&&<Button type="button" disabled={busy} onClick={()=>select(null)}>Cancelar edición</Button>}</form>}</Card>}
export function ApiCaseRecipes(){const {appointmentId}=useParams();const resource=useResource(async()=>{const consultation=await consultationForAppointment(appointmentId);const {items}=await services.listRecipes({consultationId:consultation.id});return {consultation,items};},appointmentId);return <section className="clinical-page"><h1>Recetas e indicaciones</h1><Link to={`/clinica/citas/${appointmentId}`}>Volver a consulta</Link><Resource resource={resource}>{({consultation,items})=><RecipeEditor consultation={consultation} items={items} reload={resource.reload}/>}</Resource></section>}
export function ApiMyRecipes(){const resource=useResource(()=>services.listMyRecipes(),'mine');return <section className="clinical-page"><h1>Mis indicaciones</h1><Resource resource={resource}>{({items})=><Card><RecipeList items={items}/></Card>}</Resource></section>}

const treatmentLabels = {nombre:'Nombre',descripcion:'Descripción',objetivo:'Objetivo',fecha_inicio:'Fecha de inicio',fecha_fin:'Fecha de fin',activo:'Activo'};
const progressLabels = {movilidad:'Movilidad',nivel_dolor:'Dolor (0–10)',ejercicios_realizados:'Ejercicios realizados',avances:'Avances',observaciones:'Observaciones clínicas privadas',recomendaciones:'Recomendaciones'};
const blankTreatment = {nombre:'',descripcion:'',objetivo:'',fecha_inicio:null,fecha_fin:null,activo:true};
const blankProgress = {movilidad:'',nivel_dolor:null,ejercicios_realizados:'',avances:'',observaciones:'',recomendaciones:''};
function ClinicalDetails({item,labels,fields}) {
  return <dl className="clinical-detail-list">{fields.filter(k=>Object.hasOwn(item,k)).map(k=><div key={k}><dt>{labels[k]}</dt><dd>{typeof item[k]==='boolean' ? (item[k]?'Sí':'No') : item[k]===null||item[k]===''?'—':item[k]}</dd></div>)}</dl>;
}
function FollowupEditor({record,defaults,labels,fields,save,reload,onCancel,onBusyChange,title}) {
  const [values,setValues]=useState(()=>Object.fromEntries(fields.map(k=>[k,record?.[k]??defaults[k]])));
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(null);
  const lock=useRef(false);
  const dirty=!record || fields.some(k=>values[k]!==record[k]);
  const conflict=error?.code==='CONFLICT';
  const set=(key,value)=>setValues(previous=>({...previous,[key]:value}));
  async function submit(event) {
    event.preventDefault();
    if(lock.current||conflict||!dirty)return;
    lock.current=true;setBusy(true);onBusyChange?.(true);setError(null);
    try { await save(values,record?.revision);reload(); }
    catch(err){setError(err);}
    finally {lock.current=false;setBusy(false);onBusyChange?.(false);}
  }
  return <form className="clinical-form" onSubmit={submit}>
    <h3>{title}</h3>
    {fields.map(k=>k==='activo' ? <label key={k} className="clinical-checkbox"><input type="checkbox" checked={values[k]} disabled={busy} onChange={e=>set(k,e.target.checked)}/>{labels[k]}</label> :
      <label key={k} className="clinical-field">{labels[k]}
        {k==='nombre' ? <input required maxLength={150} value={values[k]} disabled={busy} onChange={e=>set(k,e.target.value)}/> :
          ['fecha_inicio','fecha_fin'].includes(k) ? <input type="date" value={values[k]??''} disabled={busy} onChange={e=>set(k,e.target.value||null)}/> :
          k==='nivel_dolor' ? <input type="number" min={0} max={10} step={1} value={values[k]??''} disabled={busy} onChange={e=>set(k,e.target.value===''?null:Number(e.target.value))}/> :
          <textarea value={values[k]} disabled={busy} onChange={e=>set(k,e.target.value)}/>}
      </label>)}
    <ErrorBox error={error}/>
    {conflict&&<><p>El registro o el estado de la atención cambió. Recarga y revisa los datos antes de volver a editar. Los cambios sin guardar se descartarán.</p><Button type="button" onClick={reload}>Recargar seguimiento</Button></>}
    <div className="clinical-actions"><Button type="submit" disabled={busy||conflict||!dirty}>{busy?'Guardando…':'Guardar'}</Button>{onCancel&&<Button type="button" disabled={busy} onClick={onCancel}>Cancelar edición</Button>}</div>
  </form>;
}
function TreatmentPanel({consultation,items,reload,editable}) {
  const [selected,setSelected]=useState(null);
  const [editingBusy,setEditingBusy]=useState(false);
  const refresh=()=>{setSelected(null);reload();};
  return <Card><h2>Tratamientos</h2>{items.length?<ul className="clinical-record-list">{items.map(item=><li key={item.id}><div><ClinicalDetails item={item} fields={TREATMENT_FIELDS} labels={treatmentLabels}/></div>{editable&&<Button disabled={editingBusy} onClick={()=>setSelected(item)}>Editar tratamiento</Button>}</li>)}</ul>:<p>No hay tratamientos registrados.</p>}
    {editable&&<FollowupEditor key={selected?`${selected.id}-${selected.revision}`:'new'} record={selected} defaults={blankTreatment} labels={treatmentLabels} fields={TREATMENT_FIELDS} title={selected?'Editar tratamiento':'Nuevo tratamiento'} reload={refresh} onBusyChange={setEditingBusy} onCancel={selected?()=>setSelected(null):undefined} save={(data,revision)=>selected?services.updateApiTreatment({id:selected.id,revision,data}):services.createApiTreatment({consultationId:consultation.id,data})}/>}
  </Card>;
}
function ApiCaseFollowup({consultation}) {
  const treatments=useResource(()=>services.listApiTreatments({consultationId:consultation.id}),consultation.id);
  const progress=useResource(()=>services.getApiProgress({consultationId:consultation.id}),consultation.id);
  const editable=consultation.status==='EN_PROCESO'&&consultation.consultationStatus==='EN_PROCESO'&&!consultation.clinicalNotesRestricted;
  return <>
    <Resource resource={treatments}>{({items})=><TreatmentPanel consultation={consultation} items={items} editable={editable} reload={treatments.reload}/>}</Resource>
    <Resource resource={progress}>{({item})=><Card><h2>Progreso clínico</h2>{item?<ClinicalDetails item={item} fields={PROGRESS_FIELDS} labels={progressLabels}/>:<p>No hay progreso registrado.</p>}
      {editable&&<FollowupEditor key={item?.revision??'new'} record={item} defaults={blankProgress} fields={PROGRESS_FIELDS} labels={progressLabels} title={item?'Actualizar progreso':'Registrar progreso'} reload={progress.reload} save={(data,revision)=>item?services.updateApiProgress({consultationId:consultation.id,revision,data}):services.createApiProgress({consultationId:consultation.id,data})}/>}
    </Card>}</Resource>
  </>;
}
export function ApiMyProgress() {
  const resource=useResource(()=>services.getMyApiFollowup(),'my-followup');
  const publicFields=PROGRESS_FIELDS.filter(k=>k!=='observaciones');
  return <section className="clinical-page"><h1>Mi progreso</h1><p>Consulta tus tratamientos y el seguimiento de tus atenciones.</p>
    <Resource resource={resource}>{({items,treatments})=><>
      <Card><h2>Mis tratamientos</h2>{treatments.length?<ul className="clinical-record-list">{treatments.map(item=><li key={item.id}><ClinicalDetails item={item} fields={TREATMENT_FIELDS} labels={treatmentLabels}/></li>)}</ul>:<p>No hay tratamientos registrados.</p>}</Card>
      <Card><h2>Historial de progreso</h2>{items.length?<ol className="clinical-timeline">{items.map(item=><li key={item.id}><h3>Atención del {item.fecha}</h3><ClinicalDetails item={item} fields={publicFields} labels={progressLabels}/></li>)}</ol>:<p>No hay registros de progreso.</p>}</Card>
    </>}</Resource>
  </section>;
}
