import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { services } from '../../di/container.js';
import { PATIENT_CREATE_SCHEMA, PATIENT_EDIT_SCHEMA, validatePatientCreate, validatePatientEdit } from '../../domain/schemas/patients.js';
import { PHYSIOTHERAPIST_CREATE_SCHEMA, PHYSIOTHERAPIST_EDIT_SCHEMA, validatePhysiotherapistCreate, validatePhysiotherapistEdit } from '../../domain/schemas/physiotherapists.js';
import { SERVICE_SCHEMA, validateServiceInput } from '../../domain/schemas/services.js';
import { Alert, Badge, Button, Card, FormField, PageState } from '../../shared/ui/index.js';
import { useAuth } from '../auth/AuthProvider.jsx';
import { MASTER_CONFIG, canManage, fieldProps, formValues, clearPasswords, money, errorPresentation } from './presentation.js';
import './masters.css';

const ACCOUNT_NOTICE = 'Alta simulada: no crea un acceso nuevo ni envía credenciales. No uses contraseñas reales.';
const SCHEDULE_NOTICE = 'Jornadas de referencia; no indica turnos reservables. La disponibilidad de citas está fuera de alcance.';

// Each render scope belongs to one identity/resource. Both errors and successes
// are discarded after replacement/unmount, independently of repository guards.
function useScope(identity) {
  const { session } = useAuth();
  const scope = useMemo(() => ({}), [session, identity]);
  const current = useRef(scope);
  const mounted = useRef(true);
  current.current = scope;
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  return { session, scope, isCurrent: () => mounted.current && current.current === scope };
}
function useResource(method, input, identity, enabled = true) {
  const guard = useScope(identity);
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    let active = true;
    if (enabled) {
      setResult({ scope: guard.scope, loading: true });
      services[method](input).then(
        (data) => { if (active && guard.isCurrent()) setResult({ scope: guard.scope, data }); },
        (error) => { if (active && guard.isCurrent()) setResult({ scope: guard.scope, error }); },
      );
    }
    return () => { active = false; };
  }, [method, guard.scope, attempt, enabled]); // input is represented by identity
  return { ...guard, ...(result?.scope === guard.scope ? result : { loading: true }),
    retry: () => retry((n) => n + 1) };
}
function Shell({ title, children, referenceDate }) {
  const location = useLocation();
  const notice = typeof location.state?.masterSuccess === 'string' ? location.state.masterSuccess : '';
  const noticeRef = useRef(null);
  useEffect(() => { if (notice) noticeRef.current?.focus(); }, [notice, location.key]);
  return <section className="masters-page" aria-label={title}>
    <header className="masters-heading"><p className="masters-eyebrow">Gestión · demostración</p><h1>{title}</h1>
      <p>Datos ficticios en memoria hasta recargar. No conectado a una API.</p>
      {referenceDate && <p>Fecha de referencia ficticia: <time dateTime={referenceDate}>{referenceDate}</time></p>}
    </header>{notice && <div role="status" tabIndex={-1} ref={noticeRef}><Alert tone="success">{notice}</Alert></div>}{children}
  </section>;
}
function Failure({ error, retry, back }) {
  return <PageState {...errorPresentation(error)} action={<div className="masters-actions">
    {retry && !['FORBIDDEN', 'NOT_FOUND', 'UNAUTHENTICATED', 'POLICY_REQUIRED'].includes(error?.code)
      && <Button onClick={retry}>Reintentar</Button>}
    {back && <Link to={back}>Volver</Link>}
  </div>} />;
}
function Denied({ title }) {
  return <Shell title={title}><PageState kind="forbidden" title="Acceso no permitido"
    description="Tu rol no puede realizar esta operación." action={<Link to="/">Volver a mi panel</Link>} /></Shell>;
}
function Status({ active }) { return <Badge tone={active ? 'success' : 'neutral'}>{active ? 'Activo' : 'Inactivo'}</Badge>; }

function MasterList({ kind }) {
  const config = MASTER_CONFIG[kind];
  const { session } = useAuth();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const allowed = kind !== 'patient' || session?.user.role !== 'PACIENTE';
  const result = useResource(config.list, { buscar: query }, `${kind}:list:${query}`, allowed);
  if (!allowed) return <Denied title={config.title} />;
  return <Shell title={config.title} referenceDate={result.data?.referenceDate}>
    <div className="masters-toolbar">
      <form className="masters-search" onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); }}>
        <label htmlFor={`masters-search-${kind}`}>Buscar {config.title.toLowerCase()}</label>
        <div className="masters-actions"><input id={`masters-search-${kind}`} type="search" value={search}
          onChange={(e) => setSearch(e.target.value)} />
          <Button type="submit">Buscar</Button><Button variant="secondary" onClick={() => { setSearch(''); setQuery(''); }}>Limpiar</Button></div>
        <p className="masters-note">{kind === 'patient' ? 'Nombre, apellidos, usuario, correo o teléfono.'
          : kind === 'physio' ? 'Nombre, apellidos, especialidad o cédula.' : 'Nombre o descripción.'}</p>
      </form>
      {canManage(kind, session?.user.role) && <Link className="masters-link-button" to={`${config.path}/nuevo`}>Registrar {config.singular}</Link>}
    </div>
    {result.loading ? <PageState kind="loading" title="Cargando registros" /> : result.error
      ? <Failure error={result.error} retry={result.retry} back="/" />
      : !result.data.items.length ? <PageState kind="empty" title={query ? 'Sin coincidencias' : 'Sin registros'}
        description={query ? 'Prueba otra búsqueda entre los registros que puedes consultar.' : 'Todavía no hay registros visibles para tu cuenta.'} />
        : <div className="masters-table-scroll" role="region" aria-label={`Listado de ${config.title}`} tabIndex={0}>
          <table className="masters-table"><caption>{config.title} · datos ficticios</caption>
            <thead><tr><th scope="col">Nombre</th><th scope="col">{kind === 'patient' ? 'Contacto' : kind === 'physio' ? 'Información profesional' : 'Precio base y duración'}</th>
              <th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
            <tbody>{result.data.items.map((item) => <tr key={item.id}>
              <th scope="row">{item.displayName || item.nombre}</th>
              <td>{kind === 'patient' ? <>{item.username}<br />{item.email}<br />{item.telefono || 'Sin teléfono'}</>
                : kind === 'physio' ? <>{item.especialidad || 'Sin especialidad'}<br />Cédula: {item.cedula_profesional || 'Sin registrar'}</>
                  : <>{money(item.precioBaseCents)} MXN<br />{item.duracion_minutos} minutos</>}</td>
              <td><Status active={item.activo} /></td><td><div className="masters-actions">
                <Link to={`${config.path}/${item.id}`}>Ver detalle<span className="masters-sr-only"> de {item.displayName || item.nombre}</span></Link>
                {kind === 'physio' && <Link to={`${config.path}/${item.id}/horarios`}>Ver jornadas<span className="masters-sr-only"> de {item.displayName}</span></Link>}
              </div></td></tr>)}</tbody></table></div>}
  </Shell>;
}

function Details({ kind, item, role }) {
  const rows = kind === 'patient' ? [
    ['Usuario', item.username], ['Correo', item.email], ['Teléfono', item.telefono],
    ['Fecha de nacimiento', item.fecha_nacimiento], ['Dirección', item.direccion],
    ['Contacto de emergencia', item.contacto_emergencia], ['Teléfono de emergencia', item.telefono_emergencia],
  ] : kind === 'physio' ? [['Especialidad', item.especialidad], ['Cédula profesional', item.cedula_profesional],
    ['Descripción', item.descripcion], ['Fecha de registro', item.fecha_registro],
    ...(Object.hasOwn(item, 'email') ? [['Correo', item.email], ['Teléfono', item.telefono]] : [])]
    : [['Descripción', item.descripcion], ['Precio base estimado', `${money(item.precioBaseCents)} MXN`],
      ['Duración de sesión', `${item.duracion_minutos} minutos`]];
  return <><dl className="masters-details">{rows.map(([label, value]) => <div key={label}>
    <dt>{label}</dt><dd>{value || 'Sin registrar'}</dd></div>)}</dl>
    {kind === 'patient' && ['FISIOTERAPEUTA', 'PACIENTE'].includes(role) && Object.hasOwn(item, 'antecedentes_medicos')
      && <section><h2>Antecedentes médicos autorizados</h2><p className="masters-text">{item.antecedentes_medicos || 'Sin antecedentes registrados.'}</p></section>}
    {kind === 'patient' && role === 'ADMINISTRADOR' && <Alert tone="info">El acceso administrativo a antecedentes médicos permanece bloqueado.</Alert>}
  </>;
}
function MasterDetail({ kind }) {
  const { id } = useParams();
  const config = MASTER_CONFIG[kind];
  const result = useResource(config.get, { id }, `${kind}:${id}`);
  const [change, setChange] = useState(null);
  const [mutation, setMutation] = useState(null);
  const lock = useRef(false);
  const role = result.session?.user.role;
  const activeMutation = mutation?.scope === result.scope ? mutation : null;
  const activeChange = change?.scope === result.scope ? change : null;
  async function confirmState() {
    if (lock.current || !activeChange) return;
    lock.current = true;
    setMutation({ scope: result.scope, busy: true });
    try {
      await services.setPhysiotherapistActive({ id, activo: !activeChange.active, expectedActive: activeChange.active });
      if (result.isCurrent()) {
        setChange(null); setMutation({ scope: result.scope, success: 'Estado actualizado correctamente.' }); result.retry();
      }
    } catch (error) { if (result.isCurrent()) setMutation({ scope: result.scope, error }); }
    finally { lock.current = false; }
  }
  return <Shell title={`Detalle de ${config.singular}`} referenceDate={result.data?.referenceDate}>
    {result.loading ? <PageState kind="loading" /> : result.error ? <Failure error={result.error} retry={result.retry} back={role === 'PACIENTE' && kind === 'patient' ? '/' : config.path} />
      : <Card><h2>{result.data.item.displayName || result.data.item.nombre}</h2><Status active={result.data.item.activo} />
        <Details kind={kind} item={result.data.item} role={role} />
        <div className="masters-actions">
          {canManage(kind, role) && <Link to={`${config.path}/${id}/editar`}>Editar datos</Link>}
          {kind === 'patient' && role === 'ADMINISTRADOR' && result.data.item.activo
            && <Link to={`${config.path}/${id}/desactivar`}>Desactivar paciente</Link>}
          {kind === 'physio' && <Link to={`${config.path}/${id}/horarios`}>Ver jornadas de referencia</Link>}
          {kind === 'physio' && role === 'ADMINISTRADOR' && <Button variant="secondary" disabled={activeMutation?.busy}
            onClick={() => { setMutation(null); setChange({ scope: result.scope, active: result.data.item.activo }); }}>
            {result.data.item.activo ? 'Desactivar profesional' : 'Reactivar profesional'}</Button>}
        </div>
        {activeChange && <section className="masters-confirm" aria-label="Confirmar cambio de estado">
          <h3>{activeChange.active ? 'Confirmar desactivación' : 'Confirmar reactivación'}</h3>
          <p>El cambio afecta al acceso de la cuenta, sin borrar su historial. La desactivación se bloqueará si tiene citas activas o futuras.</p>
          <div className="masters-actions"><Button variant="secondary" disabled={activeMutation?.busy} onClick={() => setChange(null)}>Conservar estado</Button>
            <Button disabled={activeMutation?.busy} onClick={confirmState}>{activeMutation?.busy ? 'Guardando…' : 'Confirmar cambio'}</Button></div>
        </section>}
        <div role="status">{activeMutation?.success && <Alert tone="success">{activeMutation.success}</Alert>}</div>
        {activeMutation?.error && <><Failure error={activeMutation.error} />
          {activeMutation.error.code === 'CONFLICT' && <Button variant="secondary"
            onClick={() => { setChange(null); setMutation(null); result.retry(); }}>Actualizar datos antes de confirmar de nuevo</Button>}</>}
        {kind === 'patient' && <p className="masters-note">Historial clínico completo: pendiente, fuera de estos módulos.</p>}
      </Card>}
    <p><Link to={kind === 'patient' && role === 'PACIENTE' ? '/' : config.path}>Volver {kind === 'patient' && role === 'PACIENTE' ? 'a mi panel' : 'al listado'}</Link></p>
  </Shell>;
}

const schemas = { patient: [PATIENT_CREATE_SCHEMA, PATIENT_EDIT_SCHEMA, validatePatientCreate, validatePatientEdit],
  physio: [PHYSIOTHERAPIST_CREATE_SCHEMA, PHYSIOTHERAPIST_EDIT_SCHEMA, validatePhysiotherapistCreate, validatePhysiotherapistEdit],
  service: [SERVICE_SCHEMA, SERVICE_SCHEMA, validateServiceInput, validateServiceInput] };
function MasterForm({ kind, mode = 'create' }) {
  const { id } = useParams();
  const { session } = useAuth();
  const sessionKey = useRef({ session, version: 0 });
  if (sessionKey.current.session !== session) sessionKey.current = { session, version: sessionKey.current.version + 1 };
  const config = MASTER_CONFIG[kind];
  const edit = mode === 'edit';
  const allowed = canManage(kind, session?.user.role);
  const result = useResource(config.get, { id }, `${kind}:form:${mode}:${id}`, edit && allowed);
  if (!allowed) return <Denied title={`Gestionar ${config.singular}`} />;
  return <Shell title={`${edit ? 'Editar' : 'Registrar'} ${config.singular}`} referenceDate={result.data?.referenceDate}>
    {edit && result.loading ? <PageState kind="loading" /> : edit && result.error
      ? <Failure error={result.error} retry={result.retry} back={config.path} />
      : <FormBody key={`${kind}:${mode}:${id}:${sessionKey.current.version}`} kind={kind} edit={edit} id={id}
        item={edit ? result.data.item : undefined} />}
  </Shell>;
}
function FormBody({ kind, edit, id, item }) {
  const config = MASTER_CONFIG[kind];
  const schema = schemas[kind][edit ? 1 : 0];
  const validate = schemas[kind][edit ? 3 : 2];
  const [values, setValues] = useState(() => formValues(schema, item));
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState(null);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const inputs = useRef({});
  const summary = useRef(null);
  const lock = useRef(false);
  const guard = useScope(`${kind}:save:${id}:${edit}`);
  const navigate = useNavigate();
  const cancel = edit ? `${config.path}/${id}` : config.path;
  const secretValues = useRef(values);
  secretValues.current = values;
  useEffect(() => () => {
    // This is an owned form object, never a DTO/store entity. Clear the last
    // state object too, so an in-flight closure does not retain its keys.
    if (Object.hasOwn(secretValues.current, 'password1')) secretValues.current.password1 = '';
    if (Object.hasOwn(secretValues.current, 'password2')) secretValues.current.password2 = '';
    secretValues.current = clearPasswords(secretValues.current);
  }, []);
  function showErrors(next) {
    setErrors(next);
    requestAnimationFrame(() => {
      if (!guard.isCurrent()) return;
      const first = schema.find((f) => next[f.name]);
      if (first) inputs.current[first.name]?.focus(); else summary.current?.focus();
    });
  }
  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    setFailure(null); setSuccess(false);
    const checked = validate(values, { isEdit: edit });
    checked.values = clearPasswords(checked.values);
    if (!checked.valid) { showErrors(checked.errors); return; }
    lock.current = true; setBusy(true); setErrors({});
    // Send original field strings: the use case owns normalization/validation.
    // In particular ServiceInput uses precio_base, not normalized precioBaseCents.
    const data = { ...values };
    try {
      const saved = await services[edit ? config.update : config.create]({ ...(edit ? { id } : {}), data });
      if (guard.isCurrent()) {
        setValues((v) => clearPasswords(v)); setSuccess(true);
        navigate(`${config.path}/${saved.item.id}`, { replace: true, state: { masterSuccess: 'Registro guardado correctamente.' } });
      }
    } catch (error) {
      if (guard.isCurrent()) { setFailure(error); showErrors(error.fieldErrors || {}); }
    } finally {
      if (Object.hasOwn(data, 'password1')) data.password1 = '';
      if (Object.hasOwn(data, 'password2')) data.password2 = '';
      lock.current = false; if (guard.isCurrent()) setBusy(false);
    }
  }
  return <Card>
    {!edit && kind !== 'service' && <Alert tone="info">{ACCOUNT_NOTICE}</Alert>}
    {kind === 'patient' && <p className="masters-note">Solo datos generales. No se solicitan ni modifican antecedentes médicos.</p>}
    {edit && item?.username && <p>Usuario: {item.username} (no editable)</p>}
    <form noValidate onSubmit={submit}>
      {(failure || Object.keys(errors).length > 0) && <div className="masters-error-summary" ref={summary} tabIndex={-1} role="alert">
        <h2>No se pudo guardar</h2>{failure && <p>{failure.message}</p>}
        <ul>{Object.entries(errors).map(([name, text]) => <li key={name}><button type="button"
          onClick={() => inputs.current[name]?.focus()}>{schema.find((f) => f.name === name)?.label || 'Formulario'}: {text}</button></li>)}</ul>
      </div>}
      <div className="masters-form-grid">{schema.map((field) => <div key={field.name} className={field.control === 'textarea' ? 'masters-wide' : undefined}>
        <FormField {...fieldProps(field)} {...(field.control === 'checkbox' ? { checked: values[field.name] } : { value: values[field.name] })}
          error={errors[field.name]} disabled={busy} inputRef={(node) => { inputs.current[field.name] = node; }}
          onChange={(e) => { const value = field.control === 'checkbox' ? e.target.checked : e.target.value;
            setValues((old) => ({ ...old, [field.name]: value })); }} />
      </div>)}</div>
      <div className="masters-actions masters-form-actions">
        <Button type="button" variant="secondary" disabled={busy} onClick={() => { setValues((v) => clearPasswords(v)); navigate(cancel); }}>Cancelar sin guardar</Button>
        <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</Button>
      </div>
      <p role="status">{success ? 'Registro guardado correctamente.' : busy ? 'Operación en curso.' : ''}</p>
    </form>
  </Card>;
}

export function PatientDeactivatePage() {
  const { id } = useParams();
  const { session } = useAuth();
  const allowed = session?.user.role === 'ADMINISTRADOR';
  const result = useResource('getPatient', { id }, `patient:deactivate:${id}`, allowed);
  const [write, setWrite] = useState(null);
  const lock = useRef(false);
  const navigate = useNavigate();
  const current = write?.scope === result.scope ? write : null;
  async function deactivate() {
    if (lock.current) return;
    lock.current = true; setWrite({ scope: result.scope, busy: true });
    try {
      await services.deactivatePatient({ id });
      if (result.isCurrent()) navigate('/pacientes', { replace: true, state: { masterSuccess: 'Paciente desactivado sin borrar su historial.' } });
    } catch (error) { if (result.isCurrent()) setWrite({ scope: result.scope, error }); }
    finally { lock.current = false; }
  }
  if (!allowed) return <Denied title="Desactivar paciente" />;
  return <Shell title="Desactivar paciente" referenceDate={result.data?.referenceDate}>
    {result.loading ? <PageState kind="loading" /> : result.error ? <Failure error={result.error} retry={result.retry} back="/pacientes" />
      : <Card><h2>{result.data.item.displayName}</h2>
        <p>No se eliminarán sus citas ni su expediente. Se bloqueará el acceso. Si tiene citas activas o futuras, primero deben resolverse.</p>
        {!result.data.item.activo && <Alert>El paciente ya está inactivo. No se ofrece reactivación.</Alert>}
        {current?.error && <Failure error={current.error} />}
        <div className="masters-actions"><Button variant="secondary" disabled={current?.busy} onClick={() => navigate(`/pacientes/${id}`)}>Conservar paciente</Button>
          <Button variant="danger" disabled={current?.busy || !result.data.item.activo} onClick={deactivate}>
            {current?.busy ? 'Desactivando…' : 'Confirmar desactivación'}</Button></div>
      </Card>}
  </Shell>;
}
export function PhysiotherapistSchedulePage() {
  const { id } = useParams();
  const result = useResource('getPhysiotherapistSchedule', { id }, `physio:schedule:${id}`);
  const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  return <Shell title="Jornadas de referencia" referenceDate={result.data?.referenceDate}>
    <Alert tone="info">{SCHEDULE_NOTICE}</Alert>
    {result.loading ? <PageState kind="loading" /> : result.error
      ? <Failure error={result.error} retry={result.retry} back="/fisioterapeutas" />
      : !result.data.items.length ? <PageState kind="empty" title="Sin jornadas activas" description="No hay jornadas activas de referencia registradas." />
        : <div className="masters-table-scroll" role="region" aria-label="Jornadas activas" tabIndex={0}>
          <table className="masters-table"><caption>Jornadas activas ficticias · no son turnos libres</caption>
            <thead><tr><th scope="col">Día</th><th scope="col">Inicio</th><th scope="col">Fin</th></tr></thead>
            <tbody>{result.data.items.map((row) => <tr key={row.id}><th scope="row">{days[row.dia_semana - 1]}</th>
              <td>{row.hora_inicio}</td><td>{row.hora_fin}</td></tr>)}</tbody></table></div>}
    <p><Link to={`/fisioterapeutas/${id}`}>Volver al perfil profesional</Link></p>
  </Shell>;
}
export const PatientListPage = () => <MasterList kind="patient" />;
export const PatientDetailPage = () => <MasterDetail kind="patient" />;
export const PatientFormPage = ({ mode = 'create' }) => <MasterForm kind="patient" mode={mode} />;
export const PhysiotherapistListPage = () => <MasterList kind="physio" />;
export const PhysiotherapistDetailPage = () => <MasterDetail kind="physio" />;
export const PhysiotherapistFormPage = ({ mode = 'create' }) => <MasterForm kind="physio" mode={mode} />;
export const ServiceListPage = () => <MasterList kind="service" />;
export const ServiceDetailPage = () => <MasterDetail kind="service" />;
export const ServiceFormPage = ({ mode = 'create' }) => <MasterForm kind="service" mode={mode} />;
