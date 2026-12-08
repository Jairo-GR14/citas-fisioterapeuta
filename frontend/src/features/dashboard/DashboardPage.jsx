import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { services } from '../../di/container.js';
import { Alert, Badge, Button, Card, PageState } from '../../shared/ui/index.js';
import { useAuth } from '../auth/AuthProvider.jsx';
import {
  appointmentStates, dashboardVariants, formatCurrency, formatLocalDate, formatMetric,
} from './presentation.js';
import { featureLinksForSession } from '../navigation/routes.js';
import './dashboard.css';

function AppointmentStatus({ status }) {
  const state = appointmentStates[status];
  return <Badge tone={state?.tone ?? 'neutral'}>{state?.label ?? status}</Badge>;
}

function NextAppointment({ appointment, role }) {
  return (
    <section className="dashboard-next" aria-labelledby="dashboard-next-title">
      <p className="dashboard-eyebrow">{role === 'PACIENTE' ? 'Tu próxima sesión' : 'Próxima atención'}</p>
      <h2 id="dashboard-next-title">Próxima cita</h2>
      {!appointment ? (
        <PageState kind="empty" title="Sin próxima cita" description="No hay una próxima cita programada o confirmada para esta sesión." />
      ) : (
        <>
          <dl className="dashboard-details">
            <div><dt>Fecha y hora</dt><dd><time dateTime={`${appointment.date}T${appointment.time}`}>{formatLocalDate(appointment.date)} · {appointment.time}</time></dd></div>
            <div><dt>{role === 'PACIENTE' ? 'Fisioterapeuta' : 'Paciente'}</dt><dd>{role === 'PACIENTE' ? appointment.physiotherapistName : appointment.patientName}</dd></div>
            <div><dt>Servicio</dt><dd>{appointment.serviceName}</dd></div>
            <div><dt>Costo estimado</dt><dd>{formatCurrency(appointment.estimatedCostCents)} MXN</dd></div>
            <div><dt>Estado</dt><dd><AppointmentStatus status={appointment.status} /></dd></div>
          </dl>
          <p className="dashboard-note"><Link to={`/citas/${encodeURIComponent(appointment.id)}`}>Consultar detalle de esta cita</Link></p>
        </>
      )}
    </section>
  );
}

function Appointments({ snapshot, variant, onReset }) {
  const patient = snapshot.role === 'PACIENTE';
  const physio = snapshot.role === 'FISIOTERAPEUTA';
  return (
    <section className="dashboard-agenda" aria-labelledby="dashboard-agenda-title">
      <div className="dashboard-section-heading">
        <p className="dashboard-eyebrow">{snapshot.mode === 'api' ? 'Agenda de la clínica' : 'Agenda de demostración'}</p>
        <h2 id="dashboard-agenda-title">{variant.agendaTitle}</h2>
        <p>{snapshot.mode === 'api' ? variant.agendaDescription.replace('fecha de demostración', 'fecha local actual') : variant.agendaDescription}</p>
      </div>
      {!snapshot.appointments.length ? (
        <PageState kind="empty" title={variant.empty}
          description={snapshot.mode === 'api' ? 'No hay registros para esta lista.' : 'No hay registros en esta lista. Los indicadores corresponden al mismo escenario ficticio.'}
          action={snapshot.scenario === 'empty' ? <Button variant="secondary" onClick={onReset}>Ver escenario con datos</Button> : undefined} />
      ) : (
        <>
          <p className="dashboard-table-hint" id="dashboard-table-hint">En pantallas pequeñas puedes desplazar la tabla horizontalmente.</p>
          <div className="dashboard-table-scroll" role="region" aria-label={variant.agendaTitle} aria-describedby="dashboard-table-hint" tabIndex={0}>
            <table className="dashboard-table">
              <caption>{variant.agendaTitle} · {snapshot.mode === 'api' ? 'datos administrativos, sin notas clínicas' : 'información ficticia, sin datos clínicos'}</caption>
              <thead><tr>
                <th scope="col">Fecha y hora</th>
                {!patient && <th scope="col">Paciente</th>}
                {!physio && <th scope="col">Fisioterapeuta</th>}
                <th scope="col">Servicio</th>
                <th scope="col">Estado</th>
                <th scope="col">Detalle</th>
              </tr></thead>
              <tbody>{snapshot.appointments.map((appointment) => (
                <tr key={appointment.id}>
                  <th scope="row"><time dateTime={`${appointment.date}T${appointment.time}`}>{formatLocalDate(appointment.date)}<span className="dashboard-table-time">{appointment.time}</span></time></th>
                  {!patient && <td>{appointment.patientName}</td>}
                  {!physio && <td>{appointment.physiotherapistName}</td>}
                  <td>{appointment.serviceName}</td>
                  <td><AppointmentStatus status={appointment.status} /></td>
                  <td><Link to={`/citas/${encodeURIComponent(appointment.id)}`}>Ver cita</Link></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

function RoleDashboard({ session }) {
  const variant = dashboardVariants[session.user.role];
  const real = session.mode === 'api';
  const realLinks = real ? featureLinksForSession(session, 'api') : [];
  if (real && session.user.role === 'ADMINISTRADOR') realLinks.unshift({ to: '/usuarios', label: 'Usuarios y roles' });
  const selectorId = useId();
  const [scenario, setScenario] = useState('default');
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const requestId = useRef(0);

  useEffect(() => {
    const id = ++requestId.current;
    let active = true;
    setResult(null);
    services.getDashboard({ scenario }).then(
      (snapshot) => {
        if (active && requestId.current === id) {
          setResult({ session, scenario, attempt, snapshot });
        }
      },
      (error) => {
        if (active && requestId.current === id) {
          setResult({ session, scenario, attempt, error });
        }
      },
    );
    // Invalidates completion on scenario/account changes, retry and unmount.
    return () => { active = false; requestId.current += 1; };
  }, [session, scenario, attempt]);

  // Hide old data during render, before effect cleanup runs.
  const current = result?.session === session && result.scenario === scenario && result.attempt === attempt ? result : null;
  const snapshot = current?.snapshot?.role === session.user.role ? current.snapshot : null;
  const forbidden = current?.error?.code === 'FORBIDDEN' || current?.error?.code === 'UNAUTHENTICATED'
    || (current?.snapshot && !snapshot);
  const retry = <Button onClick={() => setAttempt((value) => value + 1)}>Reintentar</Button>;
  return (
    <div className="dashboard-page">
      <header className="dashboard-header">
        <div>
          <p className="dashboard-eyebrow">{variant.eyebrow}</p>
          <h1>{variant.title}</h1>
          <p className="dashboard-greeting">Hola, {session.user.displayName}.</p>
          <p>{variant.description}</p>
        </div>
        <Badge tone="info">{real ? 'Datos reales · Django' : 'Demostración · MOCK'}</Badge>
      </header>
      {!real && <Alert title="Información ficticia">
        Simulación local, sin conexión a Django, API ni base de datos. El control de roles es una demostración de interfaz, no seguridad real.
      </Alert>}
      <div className="dashboard-toolbar">
        {!real && <div className="dashboard-scenario">
          <label htmlFor={selectorId}>Escenario de demostración</label>
          <select id={selectorId} value={scenario} onChange={(event) => setScenario(event.target.value)}>
            <option value="default">Con datos ficticios</option>
            <option value="empty">Sin datos</option>
            <option value="error">Error simulado</option>
          </select>
        </div>}
        {snapshot && <p>{real ? 'Fecha local de consulta: ' : 'Fecha de demostración: '}<time dateTime={`${snapshot.referenceDate}T${snapshot.referenceTime}`}>{formatLocalDate(snapshot.referenceDate)} · {snapshot.referenceTime}</time>{!real && <span className="dashboard-fixed-date">Referencia local fija; no es la fecha actual.</span>}</p>}
        {real && <Button variant="secondary" onClick={() => setAttempt(value => value + 1)}>Actualizar panel</Button>}
      </div>
      <div aria-busy={!current}>
        {!current ? <PageState kind="loading" title="Cargando tu panel" description={real ? 'Consultando Django.' : 'Consultando el escenario local de demostración.'} /> : forbidden ? (
          <PageState kind="forbidden" title="Panel no disponible para esta sesión" description="La sesión cambió o no corresponde a este panel. Vuelve a iniciar sesión desde el menú." />
        ) : current.error ? (
          <PageState kind="error" title="No pudimos cargar el panel" description={real ? 'Comprueba la conexión y vuelve a intentarlo.' : 'Error de demostración. Puedes reintentar o seleccionar el escenario con datos ficticios.'} action={retry} />
        ) : snapshot && (
          <div className="dashboard-content">
            <section className="dashboard-metrics" aria-label={real ? 'Indicadores reales' : 'Indicadores de demostración'}>
              {snapshot.metrics.map((metric) => (
                <Card key={metric.id} className="dashboard-metric">
                  <h2>{metric.label}</h2>
                  <p className="dashboard-metric-value">{formatMetric(metric)}</p>
                  <p className="dashboard-metric-help">{metric.helperText}</p>
                </Card>
              ))}
            </section>
            {(session.user.role === 'FISIOTERAPEUTA' || session.user.role === 'PACIENTE') && <NextAppointment appointment={snapshot.nextAppointment} role={session.user.role} />}
            <Appointments snapshot={snapshot} variant={variant} onReset={() => setScenario('default')} />
          </div>
        )}
      </div>
      <section aria-labelledby="dashboard-modules-title">
        <div className="dashboard-section-heading">
          <p className="dashboard-eyebrow">{real ? 'Accesos de tu rol' : 'Fuera de esta entrega'}</p>
          <h2 id="dashboard-modules-title">{variant.modulesTitle}</h2>
          <p>{real ? 'Accede a los módulos conectados.' : 'Estos módulos todavía no están implementados.'}</p>
        </div>
        <ul className="dashboard-modules">
          {real ? realLinks.map(link => <li key={link.to}><Link to={link.to}>{link.label}</Link></li>) : variant.modules.map((module) => <li key={module}><span>{module}</span><Badge>Pendiente</Badge></li>)}
        </ul>
      </section>
    </div>
  );
}

export function DashboardPage() {
  const { session, loading } = useAuth();
  if (loading) return <PageState kind="loading" title="Comprobando sesión" description="Espera un momento." />;
  if (!session || !Object.hasOwn(dashboardVariants, session.user.role)) {
    return <PageState kind="forbidden" title="Se necesita una sesión" description="Inicia sesión desde el menú de acceso." />;
  }
  return <RoleDashboard key={`${session.user.id}:${session.user.role}`} session={session} />;
}
