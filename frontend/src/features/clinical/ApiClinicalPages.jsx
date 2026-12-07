import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { services } from '../../di/container.js';
import { useAuth } from '../auth/AuthProvider.jsx';
import { Alert, Button, Card, PageState } from '../../shared/ui/index.js';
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
    Promise.resolve().then(load).then(data => {if(live) setState({key, session, data});}, error => {if(live) setState({key, session, error});});
    return () => {live = false;};
  }, [key, session, revision]);
  return {state:state?.key === key && state?.session === session ? state : null, reload:() => setRevision(v => v+1)};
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
export function ApiClinicalCase(){const {appointmentId}=useParams();const resource=useResource(()=>consultationForAppointment(appointmentId),appointmentId);return <section className="clinical-page"><h1>Consulta y valoración</h1><div className="clinical-actions"><Link to="/clinica">Volver a consultas</Link><Link to={`/citas/${appointmentId}`}>Detalle de cita</Link></div><Resource resource={resource}>{item=><><Card><h2>{item.patientName}</h2><p>{item.serviceName} · {item.date} · {item.status}</p><Link to={`/indicaciones/citas/${appointmentId}`}>Indicaciones y recetas</Link></Card><AssessmentEditor key={`${item.id}-${item.updatedAt}`} item={item} reload={resource.reload}/></>}</Resource></section>}
function RecipeList({items,onSelect}){return items.length?<ul className="clinical-record-list">{items.map(item=><li key={item.id}><div><strong>Receta {item.id}</strong><dl className="clinical-detail-list">{RECIPE_FIELDS.map(k=><div key={k}><dt>{recipeLabels[k]}</dt><dd>{item[k]||'—'}</dd></div>)}</dl></div>{onSelect&&<Button onClick={()=>onSelect(item)}>Editar</Button>}</li>)}</ul>:<p>No hay recetas registradas.</p>}
function RecipeEditor({consultation,items,reload}){const [selected,setSelected]=useState(null);const [values,setValues]=useState(()=>Object.fromEntries(RECIPE_FIELDS.map(k=>[k,''])));const [busy,setBusy]=useState(false);const [error,setError]=useState(null);const lock=useRef(false);const editable=consultation.status==='EN_PROCESO'&&consultation.consultationStatus==='EN_PROCESO';function select(item){setSelected(item);setValues(Object.fromEntries(RECIPE_FIELDS.map(k=>[k,item?.[k]??''])));setError(null);}async function save(e){e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setError(null);try{if(selected)await services.updateRecipe({id:selected.id,version:selected.fecha_actualizacion,data:values});else await services.createRecipe({consultationId:consultation.id,data:values});select(null);reload();}catch(err){setError(err);}finally{lock.current=false;setBusy(false);}}return <Card><RecipeList items={items} onSelect={editable&&!busy?select:undefined}/>{editable&&<form className="clinical-form" onSubmit={save}><h2>{selected?'Editar receta':'Nueva receta'}</h2>{RECIPE_FIELDS.map(k=><label key={k} className="clinical-field">{recipeLabels[k]}<textarea required={k==='indicaciones'} maxLength={['repeticiones','frecuencia','duracion'].includes(k)?100:undefined} value={values[k]} disabled={busy} onChange={e=>setValues(v=>({...v,[k]:e.target.value}))}/></label>)}<ErrorBox error={error}/>{error?.code==='CONFLICT'&&<Button type="button" onClick={()=>{select(null);reload();}}>Recargar recetas y revisar cambios</Button>}<Button type="submit" disabled={busy||error?.code==='CONFLICT'}>Guardar receta</Button>{selected&&<Button type="button" disabled={busy} onClick={()=>select(null)}>Cancelar edición</Button>}</form>}</Card>}
export function ApiCaseRecipes(){const {appointmentId}=useParams();const resource=useResource(async()=>{const consultation=await consultationForAppointment(appointmentId);const {items}=await services.listRecipes({consultationId:consultation.id});return {consultation,items};},appointmentId);return <section className="clinical-page"><h1>Recetas e indicaciones</h1><Link to={`/clinica/citas/${appointmentId}`}>Volver a consulta</Link><Resource resource={resource}>{({consultation,items})=><RecipeEditor consultation={consultation} items={items} reload={resource.reload}/>}</Resource></section>}
export function ApiMyRecipes(){const resource=useResource(()=>services.listMyRecipes(),'mine');return <section className="clinical-page"><h1>Mis indicaciones</h1><Resource resource={resource}>{({items})=><Card><RecipeList items={items}/></Card>}</Resource></section>}
