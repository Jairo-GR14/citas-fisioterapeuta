import { useEffect, useRef, useState } from 'react';
import { addCalendarDays, calendarRange, calendarRowsInRange, moveCalendarDate, validCalendarDate } from '../../domain/calendar.js';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { services } from '../../di/container.js';
import { DATA_MODE } from '../../infrastructure/data-mode.js';
import { REFERENCE_DATE, REFERENCE_TIME } from '../../domain/dashboard.js';
import { APPOINTMENT_STATES, APPOINTMENT_STATUS_LABELS, weekdayForDate } from '../../domain/schemas/appointments.js';
import { useAuth } from '../auth/AuthProvider.jsx';
import { Alert, Badge, Button, Card, PageState } from '../../shared/ui/index.js';
import { money } from '../masters/presentation.js';
import { actionsFor, appointmentClock, calendarRow, canBook, CANCELLATION_REASONS, CLINIC_ZONE, futureSlot, validReasonId } from './presentation.js';
import './appointments.css';

const api = DATA_MODE === 'api';
const STATUS_TONES = { PROGRAMADA: 'info', CONFIRMADA: 'success', EN_PROCESO: 'warning', FINALIZADA: 'success', CANCELADA: 'danger' };
const humanDate = (date) => date ? new Intl.DateTimeFormat('es-MX', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`)) : '';
const nextMonday = '2026-12-07'; // Deterministic initial example, not the current calendar.

function Status({ status }) { return <Badge tone={STATUS_TONES[status] || 'neutral'}>{APPOINTMENT_STATUS_LABELS[status] || status}</Badge>; }
function Header({ title, description }) {
  return <header className="appointments-header">
    <p className="appointments-kicker">Agenda · {api ? 'Clínica' : 'demostración'}</p><h1>{title}</h1>
    <p>{description || (api ? 'Consulta las citas disponibles para tu cuenta.' : 'Información ficticia, almacenada solo en memoria. Sin API ni reserva real.')}</p>
    <p className="appointments-reference">{api ? `Fechas y horas de la clínica: Ciudad de México (${CLINIC_ZONE}).`
      : `Referencia de esta simulación: ${REFERENCE_DATE}, ${REFERENCE_TIME}.`}</p>
  </header>;
}
function ErrorNotice({ error }) {
  return error ? <Alert tone="error" title="No se pudo completar la operación">{error.message || 'Inténtalo de nuevo.'}
    {error.fieldErrors && Object.keys(error.fieldErrors).length > 0 &&
      <ul>{Object.entries(error.fieldErrors).map(([key, value]) => <li key={key}>{key}: {value}</li>)}</ul>}</Alert> : null;
}
function PageFailure({ error, onRetry }) {
  return <PageState kind={['NOT_FOUND', 'FORBIDDEN', 'UNAUTHENTICATED'].includes(error?.code) ? 'forbidden' : 'error'}
    title="No se pudo consultar la agenda" description={error?.message || 'Revisa tu sesión.'}
    action={<div className="appointments-actions"><Link to="/citas">Volver a citas</Link>{onRetry && <Button onClick={onRetry}>Reintentar</Button>}</div>} />;
}
function useAppointmentsResource(method, input, deps = []) {
  const { session } = useAuth();
  const [result, setResult] = useState({ loading: true });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    setResult({ loading: true });
    services[method](input).then(
      (data) => { if (active) setResult({ data }); },
      (error) => { if (active) setResult({ error }); },
    );
    return () => { active = false; };
  // The caller explicitly lists all scalar input dependencies.
  }, [method, session, version, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...result, retry: () => setVersion((old) => old + 1) };
}
function AppointmentTable({ items, role }) {
  if (!items.length) return <PageState kind="empty" title="Sin citas en esta consulta" description="Prueba otra fecha, estado o búsqueda." />;
  return <div className="appointments-table-wrap" tabIndex={0} role="region" aria-label="Listado de citas">
    <table className="appointments-table"><caption>{api ? 'Citas de la clínica' : 'Citas ficticias'} · cada registro muestra su estado, no pagos realizados.</caption>
      <thead><tr><th>Fecha y hora</th>{role !== 'PACIENTE' && <th>Paciente</th>}
        {role !== 'FISIOTERAPEUTA' && <th>Fisioterapeuta</th>}<th>Servicio</th><th>Estado</th><th>Acción</th></tr></thead>
      <tbody>{items.map((item) => <tr key={item.id}>
        <th scope="row"><time dateTime={`${item.date}T${item.time}`}>{item.date}<span className="appointments-time">{item.time}</span></time>
          {item.endLabel && <span className="appointments-time">Hasta {item.endLabel}</span>}</th>
        {role !== 'PACIENTE' && <td>{item.patientName}</td>}
        {role !== 'FISIOTERAPEUTA' && <td>{item.physiotherapistName}</td>}
        <td>{item.serviceName}</td><td><Status status={item.status} /></td>
        <td><Link to={`/citas/${encodeURIComponent(item.id)}`}>Ver detalle</Link></td>
      </tr>)}</tbody></table>
  </div>;
}
export function AppointmentListPage() {
  const { session } = useAuth();
  const location = useLocation();
  const [draft, setDraft] = useState({ buscar: '', fecha: '', estado: '' });
  const [filters, setFilters] = useState({ buscar: '', fecha: '', estado: '' });
  const result = useAppointmentsResource('listAppointments', filters, [filters]);
  return <section className="appointments-page"><Header title={session.user.role === 'PACIENTE' ? 'Mis citas' : session.user.role === 'FISIOTERAPEUTA' ? 'Mis citas asignadas' : 'Citas'} />
    {location.state?.success && <Alert tone="success">{location.state.success}</Alert>}
    <div className="appointments-toolbar"><Link className="appointments-link-button" to="/agenda">Ver calendario de citas</Link>
      {canBook(session.user.role) && <Link className="appointments-link-button" to="/citas/nueva">Agendar una cita</Link>}</div>
    <Card><form className="appointments-filters" onSubmit={(e) => { e.preventDefault(); setFilters({ ...draft }); }}>
      <label>Buscar nombre o servicio<input value={draft.buscar} maxLength={120} onChange={(e) => setDraft((v) => ({ ...v, buscar: e.target.value }))} placeholder={api ? 'Paciente o servicio' : 'Paciente, profesional o servicio'} /></label>
      <label>Fecha<input type="date" value={draft.fecha} onChange={(e) => setDraft((v) => ({ ...v, fecha: e.target.value }))} /></label>
      <label>Estado<select value={draft.estado} onChange={(e) => setDraft((v) => ({ ...v, estado: e.target.value }))}>
        <option value="">Todos</option>{APPOINTMENT_STATES.map((s) => <option key={s} value={s}>{APPOINTMENT_STATUS_LABELS[s]}</option>)}</select></label>
      <Button type="submit">Filtrar</Button><Button variant="secondary" type="button" onClick={() => { const empty = { buscar: '', fecha: '', estado: '' }; setDraft(empty); setFilters(empty); }}>Limpiar</Button>
    </form></Card>
    {result.loading ? <PageState kind="loading" /> : result.error ? <PageFailure error={result.error} onRetry={result.retry} /> :
      <><p className="appointments-count">{result.data.items.length} cita(s) visibles para tu rol.</p><AppointmentTable items={result.data.items} role={session.user.role} /></>}
  </section>;
}
const CALENDAR_LABELS = { month: 'Mes', week: 'Semana', day: 'Día', list: 'Lista' };
const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const calendarMonth = new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric', timeZone: 'UTC' });
function calendarHeading(date, view, range) {
  if (view === 'month') return calendarMonth.format(new Date(`${date}T12:00:00Z`));
  if (view === 'day') return humanDate(date);
  return `${humanDate(range.start)} – ${humanDate(addCalendarDays(range.end, -1))}`;
}
export function AgendaPage() {
  const { session } = useAuth();
  const [date, setDate] = useState(() => appointmentClock(api).date);
  const [view, setView] = useState('month');
  const range = calendarRange(date, view);
  const today = appointmentClock(api).date;
  const previous = moveCalendarDate(date, view, -1);
  const next = moveCalendarDate(date, view, 1);
  return <section className="appointments-page"><Header title="Agenda de citas" description={api ? 'Consulta tu calendario por mes, semana, día o lista.' : 'Calendario de citas ficticias. La disponibilidad se calcula aparte.'} />
    <div className="appointments-toolbar"><label>Consultar fecha <input type="date" value={date} onChange={(e) => { if (validCalendarDate(e.target.value) && calendarRange(e.target.value, view)) setDate(e.target.value); }} /></label>
      <Link className="appointments-link-button" to="/citas">Ver todas las citas</Link>
      {canBook(session.user.role) && <Link className="appointments-link-button" to="/citas/nueva">Nueva cita</Link>}</div>
    <div className="calendar-controls">
      <div className="calendar-buttons" role="group" aria-label="Navegación del calendario">
        <Button variant="secondary" aria-label="Periodo anterior" disabled={!calendarRange(previous, view)} onClick={() => setDate(previous)}>‹</Button>
        <Button variant="secondary" aria-label="Periodo siguiente" disabled={!calendarRange(next, view)} onClick={() => setDate(next)}>›</Button>
        <Button variant="secondary" onClick={() => setDate(appointmentClock(api).date)}>Hoy</Button>
      </div>
      <h2 className="appointments-day calendar-title" aria-live="polite">{range && calendarHeading(date, view, range)}</h2>
      <div className="calendar-buttons" role="group" aria-label="Vistas del calendario">
        {Object.entries(CALENDAR_LABELS).map(([key, label]) => <Button key={key} variant={view === key ? 'primary' : 'secondary'} aria-pressed={view === key} disabled={!calendarRange(date, key)} onClick={() => setView(key)}>{label}</Button>)}
      </div>
    </div>
    <div className="calendar-legend" aria-label="Estados de las citas">{APPOINTMENT_STATES.map(status => <span key={status} className={`calendar-state calendar-state--${status}`}>{APPOINTMENT_STATUS_LABELS[status]}</span>)}</div>
    {range ? <CalendarContent key={`${session.user.id}:${session.user.role}:${view}:${range.start}:${range.end}`} date={date} today={today} range={range} view={view} role={session.user.role} onSelectDay={(day) => { setDate(day); setView('day'); }} />
      : <PageState kind="empty" title="Selecciona una fecha válida" />}
  </section>;
}

function CalendarContent({ date, today, range, view, role, onSelectDay }) {
  const result = useAppointmentsResource(api ? 'listCalendar' : 'listAppointments', api ? { start: range.start, end: range.end } : {}, [range.start, range.end]);
  if (result.loading) return <PageState kind="loading" />;
  if (result.error) return <PageFailure error={result.error} onRetry={result.retry} />;
  const items = calendarRowsInRange(api ? result.data.items.map(calendarRow) : result.data.items, range.start, range.end);
  if (view === 'day' || view === 'list') return <AppointmentTable items={items} role={role} />;
  const grouped = new Map(range.days.map(day => [day, []]));
  for (const item of items) grouped.get(item.date).push(item);
  return <div className="calendar-container">
    <p className="appointments-count">{items.length} cita(s) en el periodo visible.</p>
    <div className="calendar-scroll" tabIndex={0} role="region" aria-label="Calendario de citas">
      <div className={`calendar-grid calendar-grid--${view}`}>
        {WEEKDAYS.map(day => <div className="calendar-weekday" key={day}>{day}</div>)}
        {range.days.map(day => <div key={day} className={`calendar-cell${view === 'month' && day.slice(0, 7) !== date.slice(0, 7) ? ' calendar-outside' : ''}${day === today ? ' calendar-today' : ''}`}>
          <button type="button" className="calendar-date" aria-label={`Ver citas del ${humanDate(day)}`} aria-current={day === today ? 'date' : undefined} onClick={() => onSelectDay(day)}>{Number(day.slice(8))}</button>
          {grouped.get(day).map(item => <Link key={item.id} className={`calendar-event calendar-state--${APPOINTMENT_STATES.includes(item.status) ? item.status : 'UNKNOWN'}`} to={`/citas/${encodeURIComponent(item.id)}`} aria-label={`${item.time}, ${item.serviceName}, ${APPOINTMENT_STATUS_LABELS[item.status] || item.status}, ver detalle`}>
            <span className="calendar-event-time">{item.time} · {APPOINTMENT_STATUS_LABELS[item.status] || item.status}</span>
            <span>{item.serviceName}</span>{role !== 'PACIENTE' && <span>{item.patientName}</span>}{role !== 'FISIOTERAPEUTA' && <span>{item.physiotherapistName}</span>}
          </Link>)}
        </div>)}
      </div>
    </div>
  </div>;
}
export function AppointmentDetailPage() {
  const { id } = useParams();
  const { session } = useAuth();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const result = useAppointmentsResource('getAppointment', { id }, [id]);
  const inFlight = useRef(false);
  const navigate = useNavigate();
  async function change(nextStatus) {
    if (inFlight.current || !result.data) return;
    inFlight.current = true; setBusy(nextStatus); setError(null);
    try {
      await services.changeAppointmentStatus({ id, expectedStatus: result.data.item.status, nextStatus,
        ...(api && nextStatus === 'CANCELADA' && cancelReason ? { motivo_cancelacion: cancelReason } : {}) });
      navigate('/citas', { state: { success: `Cita actualizada: ${APPOINTMENT_STATUS_LABELS[nextStatus]}.` }, replace: true });
    } catch (e) { setError(e); result.retry(); }
    finally { setBusy(''); inFlight.current = false; }
  }
  async function startClinical() {
    if (inFlight.current) return;
    inFlight.current = true; setBusy('EN_PROCESO'); setError(null);
    try { await services.startConsultation({appointmentId:id}); navigate(`/clinica/citas/${encodeURIComponent(id)}`); }
    catch (e) { setError(e); result.retry(); }
    finally { inFlight.current = false; setBusy(''); }
  }
  if (result.loading) return <section className="appointments-page"><Header title="Detalle de cita" /><PageState kind="loading" /></section>;
  if (result.error) return <section className="appointments-page"><Header title="Detalle de cita" /><PageFailure error={result.error} onRetry={result.retry} /></section>;
  const row = result.data.item;
  const role = session.user.role;
  const { manage: canManage, confirm, start, finish } = actionsFor(row, session.user, api);
  return <section className="appointments-page"><Header title="Detalle de cita" />
    <Card><div className="appointments-detail-top"><h2>{row.serviceName}</h2><Status status={row.status} /></div>
      <dl className="appointments-details">
        {[['Fecha', humanDate(row.date)], ['Hora', row.time], ['Paciente', row.patientName],
           ['Fisioterapeuta', row.physiotherapistName], ['Servicio', row.serviceName],
           ...(api ? [['Motivo de consulta', row.motivo || 'No indicado']] : []),
          ['Duración', `${row.duracion_minutos} minutos`], ['Precio estimado', `${money(row.estimatedCostCents)} MXN`]]
          .map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}
      </dl>
      <Alert tone="info">El importe estimado no acredita un pago.{!api && ' Esta cita solo existe en la demostración local.'}</Alert>

      <ErrorNotice error={error} />
      <div className="appointments-actions"><Link to="/citas">Volver a mis citas</Link>
        {canManage && <Link to={`/citas/${encodeURIComponent(id)}/reprogramar`}>Reprogramar</Link>}
        {confirm && <Button disabled={!!busy} onClick={() => change('CONFIRMADA')}>Confirmar cita</Button>}
        {api && role === 'FISIOTERAPEUTA' && session.user.physiotherapistId && String(session.user.physiotherapistId) === String(row.physiotherapistId) && row.status === 'CONFIRMADA' && <Button disabled={!!busy} onClick={startClinical}>Iniciar atención</Button>}
        {start && <Button disabled={!!busy} onClick={() => change('EN_PROCESO')}>Iniciar atención</Button>}
        {role === 'FISIOTERAPEUTA' && ['EN_PROCESO', 'FINALIZADA'].includes(row.status) &&
          <Link to={`/clinica/citas/${encodeURIComponent(id)}`}>Consulta y seguimiento</Link>}
        {finish && <Button disabled={!!busy} onClick={() => change('FINALIZADA')}>Finalizar atención</Button>}
        {api && canManage && <label>Motivo de cancelación (opcional)
          <select disabled={!!busy} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)}>
            <option value="">Sin indicar</option>
            {Object.entries(CANCELLATION_REASONS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>}
        {canManage && <Button variant="danger" disabled={!!busy} onClick={() => {
          if (window.confirm(`¿Cancelar esta cita${api ? '' : ' ficticia'}? No se podrá reactivar desde esta pantalla.`)) change('CANCELADA');
        }}>{busy === 'CANCELADA' ? 'Cancelando…' : 'Cancelar cita'}</Button>}
      </div>
    </Card>
  </section>;
}
export function AppointmentFormPage({ mode = 'create' }) {
  const edit = mode === 'reschedule';
  const { id } = useParams();
  const { session } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ patientId: session.user.patientId || '', physiotherapistId: '', serviceId: '', motivo: '', date: nextMonday, time: '' });
  const [init, setInit] = useState({ loading: true });
  const [availability, setAvailability] = useState({ loading: false, items: [] });
  const [errors, setErrors] = useState(null);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  useEffect(() => {
    let live = true;
    setInit({ loading: true });
    Promise.all([services.getBookingOptions(), ...(edit ? [services.getAppointment({ id })] : [])]).then(
      ([options, detail]) => {
        if (!live) return;
        if (detail && (!['PROGRAMADA', 'CONFIRMADA'].includes(detail.item.status) || `${detail.item.date}T${detail.item.time}` < `${REFERENCE_DATE}T${REFERENCE_TIME}`)) {
          setInit({ error: new Error('Esta cita ya no admite reprogramación.') }); return;
        }
        setInit({ options, detail });
        if (detail) setValues({ patientId: detail.item.patientId, physiotherapistId: detail.item.physiotherapistId,
          serviceId: detail.item.serviceId || options.services.find((s) => s.name === detail.item.serviceName)?.id || '',
          date: detail.item.date, time: detail.item.time });
        else if (session.user.role === 'PACIENTE') setValues((v) => ({ ...v, patientId: session.user.patientId }));
      }, (error) => { if (live) setInit({ error }); },
    );
    return () => { live = false; };
  }, [session, id, edit]);
  useEffect(() => {
    let live = true;
    if (!init.options || !values.patientId || !values.physiotherapistId || !values.serviceId || !values.date) {
      setAvailability({ loading: false, items: [] }); return;
    }
    setAvailability({ loading: true, items: [] });
    services.getAvailableSlots({ patientId: values.patientId, physiotherapistId: values.physiotherapistId,
      serviceId: values.serviceId, date: values.date, ...(edit ? { excludeId: id } : {}) }).then(
      (result) => { if (live) setAvailability({ items: result.items }); },
      (error) => { if (live) setAvailability({ error, items: [] }); },
    );
    return () => { live = false; };
  }, [init.options, values.patientId, values.physiotherapistId, values.serviceId, values.date, edit, id]);
  function update(field, value) {
    setErrors(null);
    setValues((old) => ({ ...old, [field]: value, ...(field !== 'time' && field !== 'motivo' ? { time: '' } : {}) }));
  }
  async function save(event) {
    event.preventDefault();
    if (saving.current) return;
    if (!availability.items?.includes(values.time)) { setErrors(new Error('Selecciona un horario libre de la lista.')); return; }
    saving.current = true; setBusy(true); setErrors(null);
    try {
      const result = edit
        ? await services.rescheduleAppointment({ id, data: { date: values.date, time: values.time } })
        : await services.createAppointment({ data: values });
      navigate(`/citas/${encodeURIComponent(result.item.id)}`, { replace: true });
    } catch (error) { setErrors(error); }
    finally { saving.current = false; setBusy(false); }
  }
  return <section className="appointments-page"><Header title={edit ? 'Reprogramar cita' : 'Agendar nueva cita'}
    description={api
      ? 'Selecciona un horario disponible. Django verifica nuevamente la disponibilidad al guardar.'
      : 'Selecciona una jornada disponible. La reserva se valida otra vez al guardar, para impedir traslapes en los datos de demostración.'} />
    {init.loading ? <PageState kind="loading" /> : init.error ? <PageFailure error={init.error} /> :
      <Card><form onSubmit={save} className="appointments-booking-form">
        <Alert tone="info">{api
          ? 'Los cambios se guardan en Django. Utiliza solamente datos ficticios durante las pruebas; no se procesan pagos.'
          : 'Sin pacientes reales, pagos ni confirmación externa. Los cambios se borran al recargar.'}</Alert>
        <div className="appointments-form-grid">
          <label>Paciente
            {session.user.role === 'PACIENTE' || edit ? <input value={init.options.patients.find((p) => p.id === values.patientId)?.name || init.detail?.item.patientName || ''} readOnly />
              : <select required value={values.patientId} onChange={(e) => update('patientId', e.target.value)} disabled={busy}>
                  <option value="">Selecciona un paciente</option>
                  {init.options.patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>}
          </label>
          <label>Fisioterapeuta
            {edit ? <input readOnly value={init.detail?.item.physiotherapistName || ''} />
              : <select required value={values.physiotherapistId} onChange={(e) => update('physiotherapistId', e.target.value)} disabled={busy}>
                  <option value="">Selecciona un profesional</option>
                  {init.options.physiotherapists.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.especialidad}</option>)}
                </select>}
          </label>
          <label>Servicio
            {edit ? <input readOnly value={init.detail?.item.serviceName || ''} />
              : <select required value={values.serviceId} onChange={(e) => update('serviceId', e.target.value)} disabled={busy}>
                  <option value="">Selecciona un servicio</option>
                  {init.options.services.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.duration} min · {money(s.priceCents)}</option>)}
                </select>}
          </label>
          {!edit && <label>Motivo de consulta
            <select required value={values.motivo}
              onChange={(e) => update('motivo', e.target.value)}
              disabled={busy}>
              <option value="">Selecciona un motivo</option>
              {init.options.motivos.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </label>}
          <label>Fecha<input required type="date" min={REFERENCE_DATE} value={values.date} disabled={busy} onChange={(e) => update('date', e.target.value)} /></label>
          <label>Hora disponible<select required value={values.time} disabled={busy || availability.loading || !availability.items?.length}
            onChange={(e) => update('time', e.target.value)}>
            <option value="">{availability.loading ? 'Consultando horarios…' : 'Selecciona un horario'}</option>
            {(availability.items || []).map((time) => <option key={time} value={time}>{time}</option>)}
          </select></label>
        </div>
        {availability.error && <ErrorNotice error={availability.error} />}
        {init.options && !availability.loading && !availability.error && values.patientId && values.physiotherapistId && values.serviceId && !availability.items?.length &&
          <Alert tone="info">No hay turnos libres para esa fecha y servicio. Prueba otro día o profesional.</Alert>}
        <ErrorNotice error={errors} />
        <div className="appointments-actions"><Button type="button" variant="secondary" disabled={busy} onClick={() => navigate(edit ? `/citas/${encodeURIComponent(id)}` : '/citas')}>Volver sin guardar</Button>
          <Button type="submit" disabled={busy || !availability.items?.includes(values.time)}>{busy ? 'Guardando…' : edit ? 'Guardar nueva fecha' : 'Agendar cita'}</Button></div>
      </form></Card>}
  </section>;
}
