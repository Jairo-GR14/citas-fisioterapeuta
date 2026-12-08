import { DetailedReports } from './DetailedReports.jsx';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { services } from '../../di/container.js';
import { useAuth } from '../auth/AuthProvider.jsx';
import { Alert, Badge, Button, Card, PageState } from '../../shared/ui/index.js';
import './completion.css';

const dateLabel = (date) => date ? new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`)) : 'Sin fecha';
const initial = { tipo: 'INDICACION', titulo: '', contenido: '', recomendaciones: '', proxima_revision: '' };
function Header({ title, description }) {
  const { session } = useAuth();
  return <header className="completion-heading"><p className="completion-kicker">FisioWeb · módulos complementarios</p><h1>{title}</h1>
    <p>{description}</p><Alert tone="info">{session?.mode === 'api' ? 'Información persistida en Django.' : 'Datos ficticios en memoria. No se envían notificaciones ni recetas reales; al recargar se restablece la demostración.'}</Alert></header>;
}
function Failure({ error, retry }) {
  return <PageState kind={['NOT_FOUND', 'FORBIDDEN', 'UNAUTHENTICATED'].includes(error?.code) ? 'forbidden' : 'error'}
    title="No se pudo consultar la información" description={error?.message || 'Revisa tu sesión.'}
    action={<Button variant="secondary" onClick={retry}>Reintentar</Button>} />;
}
function ErrorNotice({ error }) { return error && <Alert tone="error" title="No se pudo guardar">{error.message}
  {error.fieldErrors && Object.entries(error.fieldErrors).map(([k, v]) => <p key={k}>{k}: {v}</p>)}
</Alert>; }
function useResource(method, arg, deps = []) {
  const { session } = useAuth();
  const [state, setState] = useState({ loading: true });
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let alive = true;
    setState({ loading: true });
    services[method](arg).then((data) => { if (alive) setState({ data }); }, (error) => { if (alive) setState({ error }); });
    return () => { alive = false; };
  }, [method, session, refresh, ...deps]);
  return { ...state, retry: () => setRefresh((v) => v + 1) };
}
export function CaseIndicationsPage() {
  const { appointmentId } = useParams();
  const result = useResource('listCaseIndications', { appointmentId }, [appointmentId]);
  const [values, setValues] = useState(initial);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const set = (key, value) => setValues((v) => ({ ...v, [key]: value }));
  function select(row = null) {
    setSelected(row); setError(null); setSuccess('');
    setValues(row ? { tipo: row.tipo, titulo: row.titulo, contenido: row.contenido,
      recomendaciones: row.recomendaciones, proxima_revision: row.proxima_revision || '' } : initial);
  }
  async function save(e) {
    e.preventDefault(); if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError(null); setSuccess('');
    try {
      await services.saveIndication({ appointmentId, id: selected?.id || null, expectedRevision: selected?.revision || null,
        data: { ...values, proxima_revision: values.proxima_revision || null } });
      select(); result.retry(); setSuccess('Indicación registrada en memoria.');
    } catch (err) { setError(err); }
    finally { inFlight.current = false; setBusy(false); }
  }
  return <section className="completion-page"><Header title="Indicaciones y recetas" description="Contenido escrito por el fisioterapeuta asignado, vinculado a una consulta ficticia." />
    <p><Link to={`/clinica/citas/${encodeURIComponent(appointmentId)}`}>Volver a la consulta</Link></p>
    {success && <Alert tone="success">{success}</Alert>}
    {result.loading ? <PageState kind="loading" /> : result.error ? <Failure error={result.error} retry={result.retry} /> :
      <><Card><h2>Registros de esta atención</h2>{!result.data.items.length ? <p>No hay indicaciones todavía.</p> :
        <ul className="completion-records">{result.data.items.map((row) => <li key={row.id}><div><Badge>{row.tipo === 'RECETA' ? 'Receta' : 'Indicación'}</Badge>
          <strong>{row.titulo}</strong><p>{row.contenido}</p><small>Revisión {row.revision}</small></div>
          <Button variant="secondary" onClick={() => select(row)}>Editar</Button></li>)}</ul>}</Card>
        <Card><h2>{selected ? 'Editar registro' : 'Nuevo registro'}</h2>
          <p className="completion-note">Se permite registrar texto ficticio; esto no genera prescripciones automáticas ni sustituye la firma de un profesional.</p>
          <form className="completion-form" onSubmit={save}>
            <label>Tipo *<select value={values.tipo} disabled={busy} onChange={(e) => set('tipo', e.target.value)}><option value="INDICACION">Indicaciones</option><option value="RECETA">Receta redactada por profesional</option></select></label>
            <label>Título *<input required minLength="3" maxLength="120" value={values.titulo} disabled={busy} onChange={(e) => set('titulo', e.target.value)} /></label>
            <label>Contenido *<textarea required minLength="8" maxLength="3000" rows="5" value={values.contenido} disabled={busy} onChange={(e) => set('contenido', e.target.value)} /></label>
            <label>Recomendaciones (opcional)<textarea maxLength="1500" rows="3" value={values.recomendaciones} disabled={busy} onChange={(e) => set('recomendaciones', e.target.value)} /></label>
            <label>Próxima revisión (opcional)<input type="date" value={values.proxima_revision} disabled={busy} onChange={(e) => set('proxima_revision', e.target.value)} /></label>
            <ErrorNotice error={error}/><div className="completion-actions"><Button type="submit" disabled={busy}>{busy ? 'Guardando…' : selected ? 'Guardar cambios' : 'Registrar indicación'}</Button>
            {selected && <Button variant="secondary" disabled={busy} onClick={() => select()}>Cancelar edición</Button>}</div>
          </form></Card></>}
  </section>;
}
export function MyIndicationsPage() {
  const result = useResource('getMyIndications');
  return <section className="completion-page"><Header title="Mis indicaciones" description="Consulta de indicaciones y recetas ficticias asociadas exclusivamente a tu cuenta." />
    {result.loading ? <PageState kind="loading" /> : result.error ? <Failure error={result.error} retry={result.retry} /> :
      !result.data.items.length ? <PageState kind="empty" title="Sin indicaciones registradas" description="Tu fisioterapeuta puede agregarlas durante la atención." /> :
      <div className="completion-records">{result.data.items.map((row) => <Card key={row.id}><Badge>{row.tipo === 'RECETA' ? 'Receta' : 'Indicación'}</Badge>
        <h2>{row.titulo}</h2><p className="completion-note">{dateLabel(row.fecha)} · Consulta {row.appointmentId}</p>
        <p className="completion-pre">{row.contenido}</p>{row.recomendaciones && <p><strong>Recomendaciones:</strong> {row.recomendaciones}</p>}
        {row.proxima_revision && <p><strong>Próxima revisión:</strong> {dateLabel(row.proxima_revision)}</p>}</Card>)}</div>}
  </section>;
}
export function RatingsPage() {
  const { session } = useAuth();
  const result = useResource('listMyRatings');
  const [stars, setStars] = useState({}); const [comments, setComments] = useState({}); const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null); const [message, setMessage] = useState('');
  const inFlight = useRef(false);
  async function rate(e, appointmentId) {
    e.preventDefault(); if (inFlight.current) return;
    inFlight.current = true; setBusy(appointmentId); setError(null); setMessage('');
    try {
      await services.saveRating({ appointmentId, data: { puntuacion: Number(stars[appointmentId] || 5), comentario: comments[appointmentId] || '' } });
      setMessage(session?.mode === 'api' ? 'Calificación registrada.' : 'Calificación de demostración registrada.'); result.retry();
    } catch (err) { setError(err); }
    finally { inFlight.current = false; setBusy(null); }
  }
  return <section className="completion-page"><Header title="Calificar mi atención" description="Solo puedes calificar tus propias citas finalizadas una vez." />
    {message && <Alert tone="success">{message}</Alert>}<ErrorNotice error={error} />
    {result.loading ? <PageState kind="loading" /> : result.error ? <Failure error={result.error} retry={result.retry} /> :
      !result.data.items.length ? <PageState kind="empty" title="Sin citas finalizadas" description="Aquí podrás calificar tus atenciones terminadas." /> :
      <div className="completion-records">{result.data.items.map((r) => <Card key={r.appointmentId}><h2>{r.serviceName}</h2><p>{dateLabel(r.fecha)}</p>
        {r.calificacion ? <p><Badge tone="success">Calificada: {r.calificacion.puntuacion} / 5</Badge> {r.calificacion.comentario}</p> :
          <form className="completion-form" onSubmit={(e) => rate(e, r.appointmentId)}>
            <label>Calificación *<select value={stars[r.appointmentId] || 5} disabled={!!busy} onChange={(e) => setStars((v) => ({ ...v, [r.appointmentId]: Number(e.target.value) }))}>
              {[5,4,3,2,1].map((n) => <option key={n} value={n}>{n} de 5</option>)}</select></label>
            <label>Comentario (opcional)<textarea rows="3" maxLength="500" disabled={!!busy} value={comments[r.appointmentId] || ''}
              onChange={(e) => setComments((v) => ({ ...v, [r.appointmentId]: e.target.value }))} /></label>
            <Button type="submit" disabled={!!busy}>{busy === r.appointmentId ? 'Enviando…' : 'Calificar cita'}</Button></form>}</Card>)}</div>}
  </section>;
}
export function NotificationsPage() {
  const result = useResource('listMyNotifications');
  return <section className="completion-page"><Header title="Notificaciones" description="Resumen informativo de estados de citas. No son mensajes enviados por correo ni por teléfono." />
    {result.loading ? <PageState kind="loading" /> : result.error ? <Failure error={result.error} retry={result.retry} /> :
      !result.data.items.length ? <PageState kind="empty" title="Sin movimientos de agenda" /> :
      <Card><ul className="completion-records">{result.data.items.map((notice) => <li key={notice.id}><div>
        <strong>{notice.titulo}</strong><p>{notice.descripcion} · {dateLabel(notice.fecha)} a las {notice.hora}</p></div>
        <Link to={`/citas/${encodeURIComponent(notice.appointmentId)}`}>Ver cita</Link></li>)}</ul></Card>}
  </section>;
}
export function ApiNotificationsPage() {
  const result = useResource('listMyNotifications');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  async function mark(id) {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError(null);
    try {
      if (id === null) await services.markAllNotificationsRead();
      else await services.markNotificationRead({ id });
      result.retry();
    } catch (err) { setError(err); }
    finally { inFlight.current = false; setBusy(false); }
  }
  return <section className="completion-page"><Header title="Notificaciones" description="Mensajes internos de tu cuenta. No implica envío de correo ni SMS." />
    <ErrorNotice error={error} />
    {result.loading ? <PageState kind="loading" /> : result.error ? <Failure error={result.error} retry={result.retry} /> :
      <><Card><h2>Sin leer: {result.data.unreadCount}</h2><p>Hasta 100 notificaciones recientes. El contador incluye todas las tuyas.</p>
        <Button variant="secondary" disabled={busy || !result.data.unreadCount} onClick={() => mark(null)}>Marcar todas como leídas</Button></Card>
      {!result.data.items.length ? <PageState kind="empty" title="Sin notificaciones" /> :
        <ul className="completion-records">{result.data.items.map(n => <li key={n.id}><div>
          <Badge tone={n.leida ? 'success' : 'info'}>{n.leida ? 'Leída' : 'Sin leer'}</Badge><strong>{n.titulo}</strong>
          <p>{n.mensaje}</p><small>{n.tipo} · {new Date(n.fecha_creacion).toLocaleString('es-MX')}</small></div>
          {!n.leida && <Button variant="secondary" disabled={busy} onClick={() => mark(n.id)}>Marcar como leída</Button>}</li>)}</ul>}</>}
  </section>;
}
export function ReportsPage() {
  const { session } = useAuth();
  const result = useResource('getBasicReport');
  const statusLabel = { PROGRAMADA: 'Programadas', CONFIRMADA: 'Confirmadas', EN_PROCESO: 'En proceso', FINALIZADA: 'Finalizadas', CANCELADA: 'Canceladas' };
  return <section className="completion-page"><Header title="Reportes básicos" description="Indicadores administrativos agregados, sin expedientes clínicos ni cobros reales." />
    {session?.mode === 'api' && <DetailedReports key={session.user.id} />}
    {result.loading ? <PageState kind="loading" /> : result.error ? <Failure error={result.error} retry={result.retry} /> :
      <><div className="completion-metrics">
        {[['Pacientes activos', result.data.item.patients], ['Fisioterapeutas activos', result.data.item.physiotherapists],
          ['Servicios activos', result.data.item.services], ['Citas registradas', result.data.item.appointments],
          ['Calificaciones', result.data.item.ratingsCount],
          ['Promedio de calificación', result.data.item.averageRating === null ? 'Sin datos' : `${result.data.item.averageRating.toFixed(1)} / 5`]]
          .map(([k, v]) => <Card key={k}><h2>{k}</h2><p className="completion-number">{v}</p></Card>)}
      </div><Card><h2>Estados de las citas</h2><dl className="completion-states">{Object.entries(result.data.item.statusCounts)
        .map(([status, count]) => <div key={status}><dt>{statusLabel[status]}</dt><dd>{count}</dd></div>)}</dl></Card>
      <Card><h2>{result.data.mode === 'api' ? 'Costo final registrado de citas finalizadas' : 'Total estimado de servicios finalizados'}</h2>
        <p className="completion-number">{new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format((result.data.mode === 'api' ? result.data.item.totalFinalCompletedCents : result.data.item.totalEstimatedCompletedCents) / 100)}</p>
        {result.data.mode === 'api' && <p>Citas finalizadas sin costo final registrado: {result.data.item.completedWithoutFinalCost}</p>}
        <Alert tone="info">No representa ingresos cobrados, facturados ni contabilidad oficial.</Alert></Card></>}
  </section>;
}
