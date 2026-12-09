import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider.jsx';
import { djangoUsers } from '../../infrastructure/api/users-repository.js';
import { Alert, Badge, Button, PageState } from '../../shared/ui/index.js';
import './users.css';

const ROLES = ['ADMINISTRADOR', 'RECEPCIONISTA', 'FISIOTERAPEUTA', 'PACIENTE'];
const NEW_FORM = { username: '', password: '', first_name: '', last_name: '', email: '', telefono: '', rol: 'RECEPCIONISTA', cedula_profesional: '' };
const EDIT_FIELDS = ['first_name', 'last_name', 'email', 'telefono', 'rol'];
const shortMessage = (error) => error?.message || 'No fue posible completar la operación.';

function Header({ title, children }) {
  return <header className="users-heading"><p className="ui-eyebrow">Administración · Django real</p>
    <h1>{title}</h1><p>Los cambios se guardan en la base local de Django. Utiliza cuentas de prueba, no pacientes reales.</p>{children}
  </header>;
}
function Status({ active }) { return <Badge tone={active ? 'success' : 'neutral'}>{active ? 'Activo' : 'Inactivo'}</Badge>; }
function LoadError({ error, retry }) { return <div className="users-notice" role="alert"><Alert tone="danger">{shortMessage(error)}</Alert>
  {retry && <Button variant="secondary" onClick={retry}>Reintentar</Button>}</div>; }

// Se descarta toda respuesta si la sesión cambió o la pantalla se desmontó.
function useApiResource(key, loader) {
  const { session } = useAuth();
  const owner = `${session?.user?.id ?? ''}:${session?.user?.role ?? ''}`;
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState({ loading: true });
  useEffect(() => {
    let current = true;
    const controller = new AbortController();
    setResult({ loading: true, key, owner });
    loader(controller.signal).then(
      (data) => { if (current) setResult({ data, key, owner }); },
      (error) => { if (current && error.name !== 'AbortError') setResult({ error, key, owner }); },
    );
    return () => { current = false; controller.abort(); };
  }, [key, owner, reload]); // loader representa exactamente el key de la vista
  return { ...(result.key === key && result.owner === owner ? result : { loading: true }), retry: () => setReload((n) => n + 1) };
}

export function UsersListPage() {
  const { session } = useAuth();
  const [search, setSearch] = useState('');
  const { loading, data, error, retry } = useApiResource('users:list', (signal) => djangoUsers.list({ signal }));
  const visible = useMemo(() => (data?.items ?? []).filter((item) =>
    [item.username, item.displayName, item.first_name, item.last_name, item.email, item.role]
      .some((value) => String(value ?? '').toLowerCase().includes(search.trim().toLowerCase()))
  ), [data, search]);
  return <section className="users-page">
    <Header title="Usuarios y roles" />
    <div className="users-actions users-toolbar"><Link className="ui-button ui-button--primary" to="/usuarios/nuevo">Crear usuario</Link>
      <Button variant="secondary" onClick={retry}>Actualizar lista</Button></div>
    {loading ? <PageState kind="loading" title="Consultando usuarios" /> : error ? <LoadError error={error} retry={retry} /> : <>
      <label className="users-search">Buscar en los primeros {data.limit} registros devueltos por Django
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nombre, usuario, correo o rol" /></label>
      <p className="users-small">Mostrando {visible.length} de {data.items.length} registros recibidos. La API todavía no ofrece paginación ni búsqueda global.</p>
      {visible.length === 0 ? <PageState kind="empty" title="Sin resultados" description="No hay usuarios que coincidan con la búsqueda actual." /> :
        <div className="users-table-wrap" role="region" tabIndex={0} aria-label="Usuarios de Django">
          <table className="users-table"><caption>Usuarios reales de la base de desarrollo</caption><thead><tr>
            <th scope="col">Usuario</th><th scope="col">Nombre</th><th scope="col">Rol</th><th scope="col">Estado</th><th scope="col">Acción</th>
          </tr></thead><tbody>{visible.map((item) => <tr key={item.id}>
            <th scope="row">{item.username}{String(item.id) === session.user.id ? <small> (tu cuenta)</small> : null}</th>
            <td>{item.displayName || [item.first_name, item.last_name].filter(Boolean).join(' ') || 'Sin nombre'}</td>
            <td>{item.role}</td><td><Status active={item.activo} /></td>
            <td><Link to={`/usuarios/${item.id}`}>Ver y editar</Link></td>
          </tr>)}</tbody></table>
        </div>}
    </>}
  </section>;
}

function UserFields({ form, setForm, creation }) {
  const update = (key) => (event) => setForm((old) => ({ ...old, [key]: event.target.value }));
  return <div className="users-form-grid">
    {creation && <>
      <label>Nombre de usuario<input required maxLength={150} autoComplete="off" value={form.username} onChange={update('username')} /></label>
      <label>Contraseña inicial<input required type="password" autoComplete="new-password" maxLength={256} value={form.password} onChange={update('password')} />
        <small>Debe cumplir las reglas de contraseñas de Django; no utilices una contraseña personal.</small></label>
    </>}
    <label>Nombre(s)<input required maxLength={150} value={form.first_name} onChange={update('first_name')} /></label>
    <label>Apellidos<input required maxLength={150} value={form.last_name} onChange={update('last_name')} /></label>
    <label>Correo electrónico<input required type="email" maxLength={254} value={form.email} onChange={update('email')} /></label>
    <label>Teléfono (opcional)<input maxLength={20} value={form.telefono} onChange={update('telefono')} /></label>
    <label>Rol<select required value={form.rol} onChange={update('rol')}>{ROLES.map((role) => <option key={role} value={role}>{role}</option>)}</select></label>
    {creation && form.rol === 'FISIOTERAPEUTA' && <label>Cédula profesional (obligatoria)<input required maxLength={50} value={form.cedula_profesional} onChange={update('cedula_profesional')} /></label>}
  </div>;
}

export function UsersCreatePage() {
  const navigate = useNavigate();
  const [form, setForm] = useState(NEW_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const { cedula_profesional, ...base } = form;
      const user = await djangoUsers.create({ ...base, username: form.username.trim(), email: form.email.trim(),
        ...(form.rol === 'FISIOTERAPEUTA' ? { cedula_profesional: cedula_profesional.trim() } : {}) });
      setForm(NEW_FORM); // descarta la contraseña del estado de la pantalla
      navigate(`/usuarios/${user.id}`, { replace: true, state: { created: true } });
    } catch (cause) { setError(cause); }
    finally { setBusy(false); }
  }
  return <section className="users-page"><Header title="Crear usuario" />
    <p><Link to="/usuarios">Volver a usuarios</Link></p>
    <form className="users-form" onSubmit={submit}>
      <UserFields form={form} setForm={setForm} creation />
      {error && <LoadError error={error} />}
      <div className="users-actions"><Button type="submit" disabled={busy}>{busy ? 'Creando…' : 'Crear usuario en Django'}</Button>
        <Link to="/usuarios">Cancelar</Link></div>
    </form>
  </section>;
}

function formFrom(user) {
  return Object.fromEntries(EDIT_FIELDS.map((key) => [key, key === 'rol' ? user.role : (user[key] ?? '')]));
}

export function UsersDetailPage() {
  const { id } = useParams();
  const { session } = useAuth();
  const [success, setSuccess] = useState('');
  const [error, setError] = useState(null);
  const [working, setWorking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const resource = useApiResource(`users:detail:${id}`, (signal) => djangoUsers.get(id, { signal }));
  const [latest, setLatest] = useState(null);
  const [draft, setDraft] = useState(null);
  const loaded = resource.data;
  const scope = `${session?.user?.id ?? ''}:${session?.user?.role ?? ''}:${id}`;
  const current = latest?.scope === scope && latest.user.id === loaded?.id ? latest.user : loaded;
  const form = draft?.scope === scope && draft.id === current?.id ? draft.value : (current ? formFrom(current) : null);
  const isSelf = String(current?.id) === session?.user?.id;

  // Solo envía los campos editados para no alterar roles involuntariamente.
  async function save(event) {
    event.preventDefault();
    if (working || !current) return;
    const changes = Object.fromEntries(EDIT_FIELDS.filter((key) => form[key] !== formFrom(current)[key]).map((key) => [key, form[key]]));
    if (!Object.keys(changes).length) { setError(null); setSuccess('No hay cambios pendientes.'); return; }
    setWorking(true); setError(null); setSuccess('');
    try {
      const updated = await djangoUsers.update(id, changes);
      setLatest({ scope, user: updated }); setDraft({ scope, id: updated.id, value: formFrom(updated) });
      setSuccess('Cambios guardados en Django.');
    } catch (cause) { setError(cause); }
    finally { setWorking(false); }
  }
  async function changeState() {
    if (working || !current || isSelf) return;
    setWorking(true); setError(null); setSuccess('');
    try {
      const updated = await djangoUsers.setActive(id, !current.activo);
      setLatest({ scope, user: updated }); setDraft({ scope, id: updated.id, value: formFrom(updated) });
      setSuccess(`Cuenta ${updated.activo ? 'activada' : 'desactivada'} en Django.`);
    } catch (cause) { setError(cause); }
    finally { setConfirming(false); setWorking(false); }
  }
  return <section className="users-page"><Header title="Detalle de usuario" />
    <p><Link to="/usuarios">Volver al listado</Link></p>
    {resource.loading ? <PageState kind="loading" title="Consultando usuario" /> : resource.error ? <LoadError error={resource.error} retry={resource.retry} /> : current && <>
      <div className="users-identity"><div><strong>{current.username}</strong><p>Identificador: {current.id}</p></div><Status active={current.activo} /></div>
      <p className="users-small">Las cuentas de superusuario no son editables. Django valida permisos y restricciones de roles.</p>
      <form className="users-form" onSubmit={save}>
        <UserFields form={form} setForm={(fn) => setDraft({ scope, id: current.id, value: fn(form) })} creation={false} />
        {error && <LoadError error={error} />}
        {success && <div role="status"><Alert tone="success">{success}</Alert></div>}
        <div className="users-actions"><Button type="submit" disabled={working}>{working ? 'Guardando…' : 'Guardar cambios'}</Button>
          <Button variant="secondary" disabled={working || isSelf} onClick={() => { setConfirming(true); setError(null); setSuccess(''); }}>
            {current.activo ? 'Desactivar cuenta' : 'Activar cuenta'}
          </Button></div>
        {isSelf && <p className="users-small">No puedes desactivar tu propia cuenta ni cambiar tu propio rol.</p>}
      </form>
      {confirming && <div className="users-confirm" role="group" aria-label="Confirmar cambio de estado">
        <strong>Confirmar {current.activo ? 'desactivación' : 'activación'} de {current.username}</strong>
        <p>Django impedirá la operación si afecta a un superusuario o existen citas pendientes.</p>
        <div className="users-actions"><Button disabled={working} onClick={changeState}>{working ? 'Procesando…' : 'Confirmar cambio'}</Button>
          <Button variant="secondary" disabled={working} onClick={() => setConfirming(false)}>Cancelar</Button></div>
      </div>}
    </>}
  </section>;
}
