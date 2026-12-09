import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { services } from '../../di/container.js';
import { useAuth } from '../auth/AuthProvider.jsx';
import { Alert, Badge, Button, Card, PageState } from '../../shared/ui/index.js';
import './clinical.css';

const CONSULTATION_FIELDS = [
  ['valoracion_inicial', 'Valoración inicial', true, 3000],
  ['diagnostico', 'Diagnóstico fisioterapéutico', true, 1600],
  ['informacion_atencion', 'Información de la atención', true, 3000],
  ['observaciones', 'Observaciones', false, 2500],
];
const TREATMENT_FIELDS = [
  ['nombre', 'Nombre del tratamiento', true, 140],
  ['descripcion', 'Descripción', true, 2500],
  ['objetivo', 'Objetivo del tratamiento', true, 1600],
];
const PROGRESS_FIELDS = [
  ['movilidad', 'Movilidad del paciente', true, 1600],
  ['ejercicios_realizados', 'Ejercicios realizados', true, 2500],
  ['avances', 'Avances observados', true, 2500],
  ['observaciones', 'Observaciones', false, 1600],
  ['recomendaciones', 'Recomendaciones', false, 2500],
];
const initialConsultation = { valoracion_inicial: '', diagnostico: '', informacion_atencion: '', observaciones: '' };
const initialTreatment = { nombre: '', descripcion: '', objetivo: '', fecha_inicio: '2026-12-04', fecha_fin: '', activo: true };
const initialProgress = { movilidad: '', nivel_dolor: 0, ejercicios_realizados: '', avances: '', observaciones: '', recomendaciones: '' };
const dateLabel = (date) => date ? new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`)) : 'Sin fecha';
const toneFor = { CONFIRMADA: 'info', EN_PROCESO: 'warning', FINALIZADA: 'success' };
const statusLabel = { CONFIRMADA: 'Confirmada', EN_PROCESO: 'En proceso', FINALIZADA: 'Finalizada' };

function ClinicalHeader({ title, description }) {
  return <header className="clinical-heading"><p className="clinical-eyebrow">Fisio-Citas · seguimiento clínico</p>
    <h1>{title}</h1><p>{description || 'Registros completamente ficticios, disponibles solo en esta sesión de demostración.'}</p>
    <Alert tone="info">Simulación local: no es un expediente médico real, no se guarda en Django y se restablece al recargar la aplicación.</Alert>
  </header>;
}
function ClinicalError({ error }) {
  if (!error) return null;
  return <Alert tone="error" title="No se pudo completar la operación">{error.message || 'Revisa los datos e inténtalo de nuevo.'}
    {error.fieldErrors && Object.keys(error.fieldErrors).length > 0 &&
      <ul>{Object.entries(error.fieldErrors).map(([field, reason]) => <li key={field}>{reason}</li>)}</ul>}
  </Alert>;
}
function useClinicalResource({ method, arg, deps = [] }) {
  const { session } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let live = true;
    setState({ loading: true });
    services[method](arg).then(
      (data) => { if (live) setState({ data }); },
      (error) => { if (live) setState({ error }); },
    );
    return () => { live = false; };
  }, [method, session, attempt, ...deps]); // scalar deps supplied by caller
  return { ...state, retry: () => setAttempt((n) => n + 1) };
}
function ClinicalFailure({ error, retry }) {
  return <PageState kind={['NOT_FOUND', 'FORBIDDEN', 'UNAUTHENTICATED'].includes(error?.code) ? 'forbidden' : 'error'}
    title="No se puede consultar este registro" description={error?.message || 'Comprueba tu sesión.'}
    action={<div className="clinical-actions"><Link to="/clinica">Volver a la atención clínica</Link><Button variant="secondary" onClick={retry}>Reintentar</Button></div>} />;
}
function TextInputs({ spec, values, change, disabled }) {
  return spec.map(([name, label, required, maxLength]) => <label key={name} className="clinical-field">
    <span>{label}{required ? ' *' : ' (opcional)'}</span>
    {name === 'nombre' ? <input required={required} maxLength={140} disabled={disabled} value={values[name] ?? ''}
      onChange={(e) => change(name, e.target.value)} /> :
      <textarea required={required} rows={name === 'descripcion' || name === 'valoracion_inicial' ? 4 : 3}
        maxLength={maxLength || 1600}
        disabled={disabled} value={values[name] ?? ''} onChange={(e) => change(name, e.target.value)} />}
  </label>);
}
function ClinicalList({ items }) {
  if (!items.length) return <PageState kind="empty" title="Sin casos clínicos asignados" description="Confirma e inicia una cita asignada para registrar la valoración." />;
  return <div className="clinical-table-wrapper" tabIndex={0} role="region" aria-label="Atenciones asignadas"><table className="clinical-table">
    <caption>Solo citas relacionadas con el fisioterapeuta de la sesión actual.</caption>
    <thead><tr><th>Fecha</th><th>Paciente</th><th>Servicio</th><th>Estado</th><th>Acciones</th></tr></thead>
    <tbody>{items.map((item) => <tr key={item.id}><th scope="row">{dateLabel(item.date)}<small>{item.time}</small></th>
      <td>{item.patientName}</td><td>{item.serviceName}</td><td><Badge tone={toneFor[item.status]}>{statusLabel[item.status]}</Badge></td>
      <td><Link to={item.status === 'CONFIRMADA' ? `/citas/${encodeURIComponent(item.id)}` : `/clinica/citas/${encodeURIComponent(item.id)}`}>
        {item.status === 'CONFIRMADA' ? 'Ir a iniciar atención' : 'Abrir atención'}</Link></td></tr>)}</tbody>
  </table></div>;
}
export function ClinicalListPage() {
  const result = useClinicalResource({ method: 'listClinicalCases' });
  return <section className="clinical-page"><ClinicalHeader title="Atención clínica" description="Consulta únicamente las citas que tienes asignadas. Inicia la atención desde el detalle de una cita confirmada." />
    <div className="clinical-actions"><Link to="/citas">Ver mis citas</Link></div>
    {result.loading ? <PageState kind="loading" /> : result.error ? <ClinicalFailure error={result.error} retry={result.retry} />
      : <><p className="clinical-helper">{result.data.items.length} cita(s) disponibles en el módulo clínico.</p><ClinicalList items={result.data.items} /></>}
  </section>;
}
function ConsultationEditor({ appointmentId, consultation, onSaved }) {
  const [values, setValues] = useState(() => ({ ...initialConsultation,
    ...Object.fromEntries(Object.keys(initialConsultation).map((key) => [key, consultation?.[key] ?? ''])) }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const busyRef = useRef(false);
  async function save(event) {
    event.preventDefault(); if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(null);
    try {
      await services.saveConsultation({ appointmentId, data: values, expectedRevision: consultation?.revision ?? null });
      onSaved('Valoración guardada en memoria.');
    } catch (e) { setError(e); }
    finally { busyRef.current = false; setBusy(false); }
  }
  return <Card><h2>{consultation ? 'Editar valoración inicial' : 'Registrar valoración inicial'}</h2>
    <p className="clinical-helper">Campos equivalentes a la valoración del sistema Django de referencia.</p>
    <form onSubmit={save} className="clinical-form"><TextInputs spec={CONSULTATION_FIELDS} values={values}
      change={(name, value) => setValues((old) => ({ ...old, [name]: value }))} disabled={busy} />
      <ClinicalError error={error} />
      <div className="clinical-actions"><Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar valoración'}</Button></div>
    </form></Card>;
}
function ConsultationReadOnly({ item }) {
  return <Card><h2>Valoración registrada (solo lectura)</h2><dl className="clinical-detail-list">
    {CONSULTATION_FIELDS.map(([field, label]) => <div key={field}><dt>{label}</dt><dd>{item[field] || 'No se registraron observaciones.'}</dd></div>)}
  </dl></Card>;
}
function TreatmentEditor({ consultation, items, onSaved }) {
  const [selected, setSelected] = useState(null);
  const [values, setValues] = useState({ ...initialTreatment, fecha_inicio: consultation.fecha });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  function select(item) {
    setSelected(item);
    setValues(item ? { ...initialTreatment, ...item, fecha_fin: item.fecha_fin ?? '' } : { ...initialTreatment, fecha_inicio: consultation.fecha });
    setError(null);
  }
  async function save(event) {
    event.preventDefault(); if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(null);
    try {
      await services.saveTreatment({ consultationId: consultation.id, id: selected?.id ?? null,
        expectedRevision: selected?.revision ?? null,
        data: { nombre: values.nombre, descripcion: values.descripcion, objetivo: values.objetivo,
          fecha_inicio: values.fecha_inicio, fecha_fin: values.fecha_fin || null, activo: values.activo } });
      select(null); onSaved('Tratamiento actualizado en la simulación.');
    } catch (e) { setError(e); }
    finally { busyRef.current = false; setBusy(false); }
  }
  return <Card><h2>Tratamientos</h2>
    {!items.length ? <p className="clinical-helper">Todavía no hay tratamientos asociados a esta consulta.</p> :
      <ul className="clinical-record-list">{items.map((item) => <li key={item.id}>
        <div><strong>{item.nombre}</strong><p>{item.objetivo}</p><small>{dateLabel(item.fecha_inicio)} · {item.activo ? 'Activo' : 'Inactivo'}</small></div>
        <Button variant="secondary" onClick={() => select(item)}>Editar tratamiento</Button>
      </li>)}</ul>}
    <h3>{selected ? `Editar: ${selected.nombre}` : 'Nuevo tratamiento'}</h3>
    <form className="clinical-form" onSubmit={save}>
      <TextInputs spec={TREATMENT_FIELDS} values={values} change={(name, value) => setValues((v) => ({ ...v, [name]: value }))} disabled={busy} />
      <div className="clinical-form-grid"><label className="clinical-field">Fecha de inicio *<input type="date" required value={values.fecha_inicio} disabled={busy}
        onChange={(e) => setValues((v) => ({ ...v, fecha_inicio: e.target.value }))} /></label>
      <label className="clinical-field">Fecha de finalización (opcional)<input type="date" value={values.fecha_fin || ''} disabled={busy}
        min={values.fecha_inicio} onChange={(e) => setValues((v) => ({ ...v, fecha_fin: e.target.value }))} /></label></div>
      <label className="clinical-checkbox"><input type="checkbox" checked={values.activo} disabled={busy}
        onChange={(e) => setValues((v) => ({ ...v, activo: e.target.checked }))} /> Tratamiento activo</label>
      <ClinicalError error={error} /><div className="clinical-actions"><Button type="submit" disabled={busy}>{busy ? 'Guardando…' : selected ? 'Guardar cambios' : 'Registrar tratamiento'}</Button>
      {selected && <Button variant="secondary" onClick={() => select(null)} disabled={busy}>Cancelar edición</Button>}</div>
    </form></Card>;
}
function ProgressEditor({ consultation, progress, onSaved }) {
  const [values, setValues] = useState(() => ({ ...initialProgress, ...(progress || {}) }));
  const [busy, setBusy] = useState(false); const [error, setError] = useState(null);
  const busyRef = useRef(false);
  async function save(e) {
    e.preventDefault(); if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(null);
    try {
      const data = Object.fromEntries(Object.keys(initialProgress).map((key) => [key, values[key]]));
      await services.saveProgress({ consultationId: consultation.id, id: progress?.id ?? null,
        expectedRevision: progress?.revision ?? null, data });
      onSaved('Progreso actualizado en memoria.');
    } catch (err) { setError(err); }
    finally { busyRef.current = false; setBusy(false); }
  }
  return <Card><h2>{progress ? 'Actualizar progreso de la consulta' : 'Registrar progreso de la consulta'}</h2>
    <p className="clinical-helper">Un registro de progreso por consulta; el paciente podrá leer el seguimiento de sus propias citas.</p>
    <form className="clinical-form" onSubmit={save}>
      <TextInputs spec={PROGRESS_FIELDS.slice(0, 1)} values={values} change={(key, value) => setValues((v) => ({ ...v, [key]: value }))} disabled={busy} />
      <label className="clinical-field">Nivel de dolor de referencia (0–10) *<input type="number" min="0" max="10" step="1" required disabled={busy}
        value={values.nivel_dolor} onChange={(e) => setValues((v) => ({ ...v, nivel_dolor: e.target.value === '' ? '' : Number(e.target.value) }))} /></label>
      <TextInputs spec={PROGRESS_FIELDS.slice(1)} values={values} change={(key, value) => setValues((v) => ({ ...v, [key]: value }))} disabled={busy} />
      <ClinicalError error={error} /><div className="clinical-actions"><Button type="submit" disabled={busy}>{busy ? 'Guardando…' : progress ? 'Actualizar progreso' : 'Guardar progreso'}</Button></div>
    </form></Card>;
}
export function ClinicalCasePage() {
  const { appointmentId } = useParams();
  const result = useClinicalResource({ method: 'getClinicalCase', arg: { appointmentId }, deps: [appointmentId] });
  const [success, setSuccess] = useState('');
  const notifySaved = (message) => { setSuccess(message); result.retry(); };
  return <section className="clinical-page"><ClinicalHeader title="Consulta y seguimiento" />
    <div className="clinical-actions"><Link to="/clinica">Volver a mis atenciones</Link><Link to={`/citas/${encodeURIComponent(appointmentId)}`}>Detalle de cita</Link><Link to={`/indicaciones/citas/${encodeURIComponent(appointmentId)}`}>Indicaciones y recetas</Link></div>
    {success && <Alert tone="success">{success}</Alert>}
    {result.loading ? <PageState kind="loading" /> : result.error ? <ClinicalFailure error={result.error} retry={result.retry} /> : (() => {
      const { appointment, consultation, treatments, progress } = result.data.item;
      return <><Card><h2>Datos de la atención</h2><div className="clinical-summary">
        <span><strong>Paciente</strong>{appointment.patientName}</span><span><strong>Fecha</strong>{dateLabel(appointment.date)} · {appointment.time}</span>
        <span><strong>Servicio</strong>{appointment.serviceName}</span><span><strong>Estado</strong><Badge tone={toneFor[appointment.status]}>{statusLabel[appointment.status] || appointment.status}</Badge></span>
      </div></Card>
      {appointment.status === 'CONFIRMADA' && <Alert tone="info">Primero selecciona «Iniciar atención» en el detalle de la cita para registrar información clínica.</Alert>}
      {!consultation && appointment.status === 'FINALIZADA' && <Alert tone="info">Esta cita histórica no tiene valoración registrada en el prototipo.</Alert>}
      {appointment.status === 'EN_PROCESO' ? <ConsultationEditor key={consultation?.revision || 'new'} appointmentId={appointmentId} consultation={consultation} onSaved={notifySaved} />
        : consultation && <ConsultationReadOnly item={consultation} />}
      {consultation && <><TreatmentEditor key={`treatments-${consultation.id}-${treatments.map((t) => t.revision).join('-')}`} consultation={consultation}
        items={treatments} onSaved={notifySaved} />
        <ProgressEditor key={`progress-${progress[0]?.revision || 'new'}`} consultation={consultation} progress={progress[0] || null} onSaved={notifySaved} />
      </>}
    </>;
    })()}
  </section>;
}
export function MyProgressPage() {
  const result = useClinicalResource({ method: 'getMyClinicalProgress' });
  return <section className="clinical-page"><ClinicalHeader title="Mi progreso" description="Seguimiento y tratamientos asociados exclusivamente a tu cuenta de paciente ficticia." />
    <div className="clinical-actions"><Link to="/mis-indicaciones">Mis indicaciones</Link><Link to="/mis-calificaciones">Calificar atención</Link></div>
    {result.loading ? <PageState kind="loading" /> : result.error ? <PageState kind="forbidden" title="Sin acceso al progreso" description={result.error.message} /> : <>
      <Card><h2>Mis registros de evolución</h2>
        {!result.data.items.length ? <PageState kind="empty" title="Sin registros de progreso" description="El fisioterapeuta podrá registrar el seguimiento de tus citas." />
        : <ol className="clinical-timeline">{result.data.items.map((item) => <li key={item.id}>
          <div className="clinical-timeline-head"><strong>{dateLabel(item.fecha)}</strong><Badge tone="info">Dolor registrado: {item.nivel_dolor}/10</Badge></div>
          <dl className="clinical-detail-list">
            {[['Movilidad', item.movilidad], ['Ejercicios realizados', item.ejercicios_realizados], ['Avances', item.avances], ['Recomendaciones registradas', item.recomendaciones || 'Sin indicaciones registradas.']]
              .map(([title, value]) => <div key={title}><dt>{title}</dt><dd>{value}</dd></div>)}
          </dl></li>)}</ol>}
      </Card>
      <Card><h2>Mis tratamientos</h2>{!result.data.treatments.length ? <p className="clinical-helper">Todavía no hay tratamientos registrados.</p> :
        <ul className="clinical-record-list">{result.data.treatments.map((t) => <li key={t.id}>
          <div><strong>{t.nombre}</strong><p>{t.descripcion}</p><p><strong>Objetivo:</strong> {t.objetivo}</p>
            <small>Desde {dateLabel(t.fecha_inicio)} · {t.activo ? 'Activo' : 'Inactivo'}</small></div>
        </li>)}</ul>}
      </Card>
      <Alert tone="info">Contenido exclusivamente de demostración. No sigas estas indicaciones ficticias como recomendaciones clínicas.</Alert>
    </>}
  </section>;
}
