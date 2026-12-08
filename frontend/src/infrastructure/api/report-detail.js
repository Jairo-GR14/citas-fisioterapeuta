import { AppError } from '../../domain/errors.js';
import { malformed, isId, rows } from './salazar-dto.js';
const text = v => typeof v === 'string' ? v : malformed();
const count = v => Number.isSafeInteger(v) && v >= 0 ? v : malformed();
const id = v => isId(v) ? String(v) : malformed();
const date = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v ? v : malformed();
const states = ['PROGRAMADA','CONFIRMADA','EN_PROCESO','FINALIZADA','CANCELADA'];
const state = v => states.includes(v) ? v : malformed();
const bool = v => typeof v === 'boolean' ? v : malformed();
const time = v => typeof v === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : malformed();
const person = {id,name:text,active:bool,appointments:count,completed:count,lastDate:v=>v===null?null:date(v)};
const shapes = {citas:{id,date,time,patient:text,professional:text,service:text,status:state}, pacientes:person, fisioterapeutas:person,
  ingresos:{id:text,month:date,service:text,quantity:count,totalCents:count},
  calificaciones:{id,appointmentId:id,date,service:text,professional:text,score:v=>Number.isInteger(v)&&v>=1&&v<=5?v:malformed(),comment:text}};
export async function getDetailedReport(transport, user, args = {}) {
  const {kind, page=1, q='', start='', end='', status=''} = args;
  const dated = ['citas','ingresos','calificaciones'].includes(kind);
  if (!Object.hasOwn(shapes,kind) || Object.keys(args).some(k=>!['kind','page','q','start','end','status'].includes(k)) || !Number.isSafeInteger(page) || page<1 || page>100000 || typeof q!=='string' || q.length>100 || (!dated && (start||end)) || (status && (kind!=='citas'||!states.includes(status)))) throw new AppError('VALIDATION_ERROR','Filtros inválidos.');
  const query = new URLSearchParams({page:String(page)});
  if(q) query.set('q',q);
  for(const [key,value] of [['start',start],['end',end],['status',status]]) if(value) query.set(key,value);
  const p = await transport.request(`/reportes/detalle/${kind}/?${query}`);
  if(p?.mode!=='api'||p.role!=='ADMINISTRADOR'||p.role!==user.role||id(p.userId)!==String(user.id)||p.kind!==kind||p.page!==page||p.pageSize!==25) malformed();
  const items = rows(p.items,row=>{if(!row || typeof row!=='object') malformed(); return Object.fromEntries(Object.entries(shapes[kind]).map(([k,fn])=>[k,fn(row[k])]));});
  const total = count(p.total);
  if(items.length>25 || items.length!==Math.min(25,Math.max(0,total-(page-1)*25))) malformed();
  const keys = kind==='citas'?states:kind==='ingresos'?['totalFinalCents','withoutCost']:[];
  const summary=Object.fromEntries(keys.map(k=>[k,count(p.summary?.[k])]));
  return {items,total,page,pageSize:25,summary};
}
