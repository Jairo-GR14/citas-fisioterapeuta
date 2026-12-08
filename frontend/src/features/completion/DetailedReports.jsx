import { useEffect, useState } from 'react';
import { services } from '../../di/container.js';
import { Alert, Button, Card, PageState } from '../../shared/ui/index.js';
const labels = {citas:'Citas',pacientes:'Pacientes',fisioterapeutas:'Fisioterapeutas',ingresos:'Importes finales',calificaciones:'Calificaciones administrativas'};
const columns = {citas:{date:'Fecha',time:'Hora',patient:'Paciente',professional:'Profesional',service:'Servicio',status:'Estado'},
  pacientes:{name:'Paciente',active:'Activo',appointments:'Citas',completed:'Finalizadas',lastDate:'Última cita'},
  fisioterapeutas:{name:'Profesional',active:'Activo',appointments:'Citas',completed:'Finalizadas',lastDate:'Última cita'},
  ingresos:{month:'Mes',service:'Servicio',quantity:'Citas',totalCents:'Importe final'},
  calificaciones:{appointmentId:'Cita',date:'Fecha de cita',professional:'Profesional',service:'Servicio',score:'Puntuación',comment:'Comentario'}};
const states=['PROGRAMADA','CONFIRMADA','EN_PROCESO','FINALIZADA','CANCELADA'];
const money=v=>new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(v/100);
const initial={q:'',start:'',end:'',status:''};
function value(k,v) { if(k==='totalCents') return money(v); if(k==='month') return v.slice(0,7); if(k==='score') return `${v} / 5`; if(typeof v==='boolean') return v?'Sí':'No'; return v ?? 'Sin datos'; }
export function DetailedReports(){
  const [kind,setKind]=useState('citas');
  const [draft,setDraft]=useState(initial);
  const [filters,setFilters]=useState(null);
  const [page,setPage]=useState(1);
  const [result,setResult]=useState(null);
  useEffect(()=>{
    if(!filters) return;
    let active=true;
    setResult({loading:true});
    services.getDetailedReport({kind,page,...filters}).then(data=>{if(active)setResult({data});},error=>{if(active)setResult({error});});
    return()=>{active=false;};
  },[kind,filters,page]);
  const dated=['citas','ingresos','calificaciones'].includes(kind);
  const update=(k,v)=>setDraft(old=>({...old,[k]:v}));
  const choose=k=>{setKind(k);setDraft(initial);setFilters(null);setPage(1);setResult(null);};
  const submit=e=>{e.preventDefault();setResult({loading:true});setPage(1);setFilters({...draft});};
  const paginate=p=>{setResult({loading:true});setPage(p);};
  const data=result?.data;
  return <Card><h2>Reportes detallados</h2><div className="completion-actions" aria-label="Tipo de reporte">{Object.entries(labels).map(([k,label])=><Button key={k} variant={kind===k?'primary':'secondary'} onClick={()=>choose(k)} aria-pressed={kind===k}>{label}</Button>)}</div>
    <h3>{labels[kind]}</h3><form className="completion-form" onSubmit={submit}>
      <label>Buscar {kind==='ingresos'?'servicio':'por nombre o servicio'}<input value={draft.q} maxLength={100} onChange={e=>update('q',e.target.value)}/></label>
      {dated&&<><label>Desde<input type="date" value={draft.start} max={draft.end||undefined} onChange={e=>update('start',e.target.value)}/></label><label>Hasta<input type="date" value={draft.end} min={draft.start||undefined} onChange={e=>update('end',e.target.value)}/></label></>}
      {kind==='citas'&&<label>Estado<select value={draft.status} onChange={e=>update('status',e.target.value)}><option value="">Todos</option>{states.map(s=><option key={s}>{s}</option>)}</select></label>}
      <Button type="submit">Consultar reporte</Button></form>
    {kind==='ingresos'&&<p className="completion-note">Importes registrados en citas finalizadas; no representan pagos cobrados ni facturación.</p>}
    {result?.loading&&<PageState kind="loading"/>}{result?.error&&<Alert tone="error">{result.error.message}</Alert>}
    {data&&<><p role="status">{data.total} registros · Página {data.page}</p>{kind==='ingresos'&&<p>Total de importes finales: <strong>{money(data.summary.totalFinalCents)}</strong> · Finalizadas sin costo: {data.summary.withoutCost}</p>}
      {kind==='citas'&&<dl className="completion-states">{states.map(s=><div key={s}><dt>{s}</dt><dd>{data.summary[s]}</dd></div>)}</dl>}
      {!data.items.length?<p>Sin resultados.</p>:<div style={{overflowX:'auto',maxWidth:'100%'}} tabIndex={0} aria-label="Resultados del reporte"><table style={{width:'100%',borderCollapse:'collapse'}}><thead><tr>{Object.entries(columns[kind]).map(([k,label])=><th scope="col" key={k} style={{textAlign:'left',padding:'.5rem'}}>{label}</th>)}</tr></thead><tbody>{data.items.map(row=><tr key={row.id}>{Object.keys(columns[kind]).map(k=><td key={k} style={{padding:'.5rem',borderTop:'1px solid #ddd',overflowWrap:'anywhere'}}>{value(k,row[k])}</td>)}</tr>)}</tbody></table></div>}
      <div className="completion-actions"><Button variant="secondary" disabled={page===1} onClick={()=>paginate(page-1)}>Anterior</Button><Button variant="secondary" disabled={page*data.pageSize>=data.total} onClick={()=>paginate(page+1)}>Siguiente</Button></div></>}
  </Card>;
}
