import { useEffect, useRef, useState } from 'react';
import { Link, matchPath, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider.jsx';
import { DATA_MODE } from '../../infrastructure/data-mode.js';
import { LoginPage } from '../auth/LoginPage.jsx';
import { RegisterPage, ProfilePage } from '../auth/AccountPages.jsx';
import { RecoveryPage, ResetPage, PriorityContactPage } from '../auth/RecoveryPages.jsx';
import { UsersListPage, UsersCreatePage, UsersDetailPage } from '../users/UsersPages.jsx';
import { DashboardPage } from '../dashboard/DashboardPage.jsx';
import {
  PatientListPage, PatientDetailPage, PatientFormPage, PatientDeactivatePage,
  PhysiotherapistListPage, PhysiotherapistDetailPage, PhysiotherapistFormPage, PhysiotherapistSchedulePage,
  ServiceListPage, ServiceDetailPage, ServiceFormPage,
} from '../masters/index.js';
import { ROLE_CATALOG } from '../../domain/roles.js';
import { AppointmentListPage, AgendaPage, AppointmentDetailPage, AppointmentFormPage } from '../appointments/AppointmentPages.jsx';
import { ApiClinicalList, ApiClinicalCase, ApiCaseRecipes, ApiMyRecipes, ApiMyProgress } from '../clinical/ApiClinicalPages.jsx';
import { ClinicalListPage, ClinicalCasePage, MyProgressPage } from '../clinical/ClinicalPages.jsx';
import { CaseIndicationsPage, MyIndicationsPage, RatingsPage, NotificationsPage, ReportsPage, ApiNotificationsPage } from '../completion/CompletionPages.jsx';
import { Badge, Button, PageState, SharedComponentsPreview } from '../../shared/ui/index.js';
import { homeForSession, featureLinksForSession, masterLinksForSession, appointmentLinksForSession, clinicalLinksForSession, completionLinksForSession, MASTER_ROUTES, APPOINTMENT_ROUTES, CLINICAL_ROUTES, COMPLETION_ROUTES, PANEL_ROUTES, PENDING_CAPABILITIES, routeAccess, routeTitle } from './routes.js';
import './navigation.css';

const API_MODE = DATA_MODE === 'api';
const USERS_REAL_ROUTES = ['/usuarios', '/usuarios/nuevo', '/usuarios/:id'];
const isRealUsersPath = (path) => USERS_REAL_ROUTES.some((pattern) => matchPath({ path: pattern, end: true }, path));

function RealApiPendingPage({ title = 'Módulo pendiente de integración' }) {
  const { session } = useAuth();
  return (
    <section className="nav-state">
      <h1>{title}</h1>
      <PageState kind="empty" title="Tu sesión de Django está activa"
        description={`Conectado como ${session.user.displayName} (${session.user.role}). Esta pantalla aún no tiene API de datos reales. No se muestran ni se guardan datos ficticios bajo tu identidad real.`}
      />
    </section>
  );
}


function BootstrapState() {
  return <div className="nav-state" role="status"><PageState kind="loading" title="Preparando la sesión" description={API_MODE ? 'Consultando Django.' : 'Consultando la sesión de demostración en memoria.'} /></div>;
}

function SessionRedirect() {
  const { session, loading } = useAuth();
  return loading ? <BootstrapState /> : <Navigate to={homeForSession(session)} replace />;
}

function LoginRoute() {
  const { session, loading } = useAuth();
  // Keep the form mounted during login so its pending/error/focus state survives.
  return !loading && session ? <Navigate to={homeForSession(session)} replace /> : <LoginPage />;
}

const APPOINTMENT_PAGES = { AppointmentListPage, AgendaPage, AppointmentDetailPage, AppointmentFormPage };
const CLINICAL_PAGES = { ClinicalListPage, ClinicalCasePage, MyProgressPage };
const COMPLETION_PAGES = { CaseIndicationsPage, MyIndicationsPage, RatingsPage, NotificationsPage, ReportsPage };
const MASTER_PAGES = {
  PatientListPage, PatientDetailPage, PatientFormPage, PatientDeactivatePage,
  PhysiotherapistListPage, PhysiotherapistDetailPage, PhysiotherapistFormPage, PhysiotherapistSchedulePage,
  ServiceListPage, ServiceDetailPage, ServiceFormPage,
};

function RequireSession({ role, roles, children }) {
  const { session, loading } = useAuth();
  const access = routeAccess({ session, loading, role, roles });
  if (access === 'loading') return <BootstrapState />;
  if (access !== 'allowed') return <Navigate to={access} replace />;
  return children ?? <Outlet />;
}

function NavigationState({ forbidden = false }) {
  const { session } = useAuth();
  return (
    <section className="nav-state" aria-labelledby="navigation-state-title">
      <h1 id="navigation-state-title">{forbidden ? 'Acceso denegado' : 'Página no encontrada'}</h1>
      <PageState
        kind={forbidden ? 'forbidden' : 'empty'}
        title={forbidden ? 'Tu rol no permite esta operación' : 'Esta dirección no está disponible'}
        description={forbidden ? 'Vuelve a tu panel o utiliza los módulos habilitados para tu sesión.' : 'Puedes volver al inicio. Los módulos pendientes aún no tienen páginas.'}
        action={<Link className="ui-button ui-button--primary nav-link-button" to={homeForSession(session)}>{session ? 'Volver a mi panel' : 'Ir al inicio de sesión'}</Link>}
      />
    </section>
  );
}

function ApplicationLayout({ onLogout, loggingOut }) {
  const { session } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef(null);
  const menuRef = useRef(null);
  const previousLocation = useRef(location.key);
  const role = session.user.role;
  const roleLabel = ROLE_CATALOG.find((item) => item.value === role)?.label ?? 'Rol no reconocido';
  const newlyEnabled = new Set(['Agenda', 'Agenda propia', 'Agenda y disponibilidad', 'Agendar citas', 'Confirmar, reprogramar y cancelar', 'Reservar una cita', 'Mis citas', 'Reportes', 'Indicaciones y recetas', 'Mis indicaciones', 'Calificar atención']);
  const pendingEntries = (PENDING_CAPABILITIES[role] ?? []).filter((item) => !newlyEnabled.has(item) && !(API_MODE && role === 'ADMINISTRADOR' && item === 'Usuarios y roles'));

  useEffect(() => {
    if (previousLocation.current === location.key) return;
    previousLocation.current = location.key;
    setMenuOpen(false);
    document.getElementById('navigation-content')?.focus();
  }, [location.key]);

  function closeMenu() {
    setMenuOpen(false);
    toggleRef.current?.focus();
  }

  useEffect(() => {
    if (menuOpen) menuRef.current?.querySelector('a')?.focus();
  }, [menuOpen]);

  return (
    <div className="nav-shell" onKeyDown={(event) => {
      if (event.key === 'Escape' && menuOpen) { event.preventDefault(); closeMenu(); }
    }}>
      <header className="nav-header">
        <Link className="nav-brand" to={homeForSession(session)} aria-label="FisioWeb · Mi panel">
          <span className="material-icons nav-brand-mark" aria-hidden="true">spa</span>
          <span>FisioWeb<small>Tu espacio de bienestar</small></span>
        </Link>
        <div className="nav-identity"><strong>{session.user.displayName}</strong><span>{roleLabel}</span></div>
        <Button ref={toggleRef} variant="secondary" className="nav-menu-toggle" aria-controls="role-navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          {menuOpen ? 'Cerrar menú' : 'Abrir menú'}
        </Button>
      </header>
      <div className="nav-body">
        <aside id="role-navigation" ref={menuRef} className={`nav-sidebar${menuOpen ? ' nav-sidebar--open' : ''}`} aria-label={`Espacio de ${roleLabel}`}>
          <div className="nav-sidebar-heading"><p className="ui-eyebrow">Mi espacio</p><Badge tone="success">{roleLabel}</Badge></div>
          <nav aria-label="Navegación principal">
            <NavLink end to={homeForSession(session)}><span className="material-icons" aria-hidden="true">dashboard</span>Mi panel</NavLink>
            {API_MODE && <NavLink to="/perfil"><span className="material-icons" aria-hidden="true">person</span>Mi perfil</NavLink>}
            {API_MODE && role === 'PACIENTE' && <NavLink to="/contacto-prioritario"><span className="material-icons" aria-hidden="true">contact_phone</span>Contacto prioritario</NavLink>}
            {API_MODE && role === 'ADMINISTRADOR' && <NavLink to="/usuarios"><span className="material-icons" aria-hidden="true">manage_accounts</span>Usuarios y roles</NavLink>}
            {API_MODE && featureLinksForSession(session, DATA_MODE).map(({ to, label, icon }) => (
              <NavLink key={to} to={to}>
                <span className="material-icons" aria-hidden="true">{icon}</span>
                {label}
              </NavLink>
            ))}
            {!API_MODE && masterLinksForSession(session).map(({ to, label, icon }) => <NavLink key={to} to={to}><span className="material-icons" aria-hidden="true">{icon}</span>{label}</NavLink>)}
            {!API_MODE && appointmentLinksForSession(session).map(({ to, label, icon }) => <NavLink key={to} to={to}><span className="material-icons" aria-hidden="true">{icon}</span>{label}</NavLink>)}
            {!API_MODE && clinicalLinksForSession(session).map(({ to, label, icon }) => <NavLink key={to} to={to}><span className="material-icons" aria-hidden="true">{icon}</span>{label}</NavLink>)}
            {!API_MODE && completionLinksForSession(session).map(({ to, label, icon }) => <NavLink key={to} to={to}><span className="material-icons" aria-hidden="true">{icon}</span>{label}</NavLink>)}
            <NavLink to="/componentes"><span className="material-icons" aria-hidden="true">widgets</span>Catálogo de interfaz</NavLink>
          </nav>
          <section aria-labelledby="pending-capabilities-title" className="nav-pending">
            <h2 id="pending-capabilities-title">Próximos módulos</h2>
            <p>Módulos adicionales o funcionalidades que todavía requieren API real.</p>
            <ul>{pendingEntries.map((label) => <li key={label}><span>{label}</span><Badge>Pendiente</Badge></li>)}
              <li><span>{API_MODE ? 'Módulos de gestión sin API real' : 'API Django y persistencia real'}</span><Badge>Pendiente</Badge></li></ul>
          </section>
          <div className="nav-logout">
            <Button variant="secondary" disabled={loggingOut} aria-busy={loggingOut} onClick={onLogout}>{loggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</Button>
            <p>{API_MODE ? 'Tu sesión se gestiona con Django. Los datos de los módulos habilitados se guardan en Django.' : 'Sesión y cambios solo en memoria. Cerrar sesión conserva los cambios ficticios; recargar restablece los datos y cierra la sesión.'}</p>
          </div>
        </aside>
        <div id="navigation-content" tabIndex={-1} className="nav-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

// El catálogo conserva su propio main/skip link; no se anidan landmarks main.
function PanelContent({ children }) {
  return <main className="nav-panel-main">{children}</main>;
}

export function AppRoutes() {
  const location = useLocation();
  const navigate = useNavigate();
  const { session, loading, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const logoutInFlight = useRef(false);
  const hasLayout = session && (
    Object.values(PANEL_ROUTES).includes(location.pathname)
    || ['/componentes', '/acceso-denegado'].includes(location.pathname)
    || (API_MODE && (isRealUsersPath(location.pathname) || location.pathname === '/perfil'))
    || [...MASTER_ROUTES, ...APPOINTMENT_ROUTES, ...CLINICAL_ROUTES, ...COMPLETION_ROUTES].some(({ path }) => matchPath(path, location.pathname))
  );
  async function handleLogout() {
    if (logoutInFlight.current) return;
    logoutInFlight.current = true;
    setLoggingOut(true);
    setLogoutError('');
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      setLogoutError('No se pudo completar el cierre. Vuelve a iniciar sesión o reintenta desde tu panel.');
    } finally {
      logoutInFlight.current = false;
      setLoggingOut(false);
    }
  }
  const layout = <ApplicationLayout onLogout={handleLogout} loggingOut={loggingOut} />;
  useEffect(() => {
    document.title = `${API_MODE && isRealUsersPath(location.pathname) ? 'Usuarios y roles' : routeTitle(location.pathname)} · FisioWeb`;
    (document.getElementById('navigation-content') ?? document.getElementById('public-content') ?? document.getElementById('navigation-route-start'))?.focus();
  }, [location.pathname]);

  return (
    <div className="nav-app">
      <a className="ui-skip-link" href={loading ? '#navigation-route-start' : hasLayout ? '#navigation-content' : '#public-content'}>Saltar al contenido principal</a>
      {API_MODE ? <div className="nav-demo-banner"><strong>Sesión Django real · Entorno local</strong><span>La autenticación utiliza la API de Juan; usuarios y roles ya tienen API; pacientes, fisioterapeutas, horarios, citas y servicios ya tienen API; Consultas, valoraciones, recetas, tratamientos y progreso tienen conexión API; los dashboards, notificaciones, calificaciones y reportes básicos consultan datos de Django.</span><span>No utilices expedientes de pacientes reales para probar.</span></div> : <div className="nav-demo-banner"><strong>Demostración mock</strong><span>Datos ficticios · Sin conexión a Django ni a una API · Guardas solo de interfaz</span><span>Cambios en memoria hasta recargar · Altas sin acceso nuevo ni envío de credenciales</span></div>}
      {loggingOut && <p className="nav-operation" role="status">{API_MODE ? 'Cerrando sesión Django…' : 'Cerrando sesión de demostración…'}</p>}
      {logoutError && <div className="nav-operation" role="alert">{logoutError} <Button variant="secondary" onClick={() => setLogoutError('')}>Cerrar aviso</Button></div>}
      <div id="navigation-route-start" tabIndex={-1}>
      <Routes>
        <Route path="/" element={<div id="public-content" tabIndex={-1}><PanelContent><SessionRedirect /></PanelContent></div>} />
        <Route path="/login" element={<div id="public-content" tabIndex={-1}><LoginRoute /></div>} />
        {API_MODE && <>
          <Route path="/registro" element={<RegisterPage />} />
          <Route path="/recuperar-contrasena" element={<RecoveryPage />} />
          <Route path="/restablecer-contrasena" element={<ResetPage />} />
          <Route path="/contacto-prioritario" element={<PriorityContactPage />} />
        </>}
        <Route element={<RequireSession>{layout}</RequireSession>}>
          {API_MODE && <Route path="/perfil" element={<PanelContent><ProfilePage /></PanelContent>} />}
          {Object.entries(PANEL_ROUTES).map(([role, path]) => <Route key={role} path={path} element={<RequireSession role={role}><PanelContent><DashboardPage /></PanelContent></RequireSession>} />)}
          {API_MODE && <>
            <Route path="/usuarios" element={<RequireSession role="ADMINISTRADOR"><PanelContent><UsersListPage /></PanelContent></RequireSession>} />
            <Route path="/usuarios/nuevo" element={<RequireSession role="ADMINISTRADOR"><PanelContent><UsersCreatePage /></PanelContent></RequireSession>} />
            <Route path="/usuarios/:id" element={<RequireSession role="ADMINISTRADOR"><PanelContent><UsersDetailPage /></PanelContent></RequireSession>} />
          </>}
          {MASTER_ROUTES.map(({ path, page, roles, mode, api }) => {
            const Page = MASTER_PAGES[page];
            return <Route key={path} path={path} element={<RequireSession roles={roles}><PanelContent>{API_MODE && !api ? <RealApiPendingPage title="Gestión pendiente de API" /> : <Page mode={mode} />}</PanelContent></RequireSession>} />;
          })}
          {APPOINTMENT_ROUTES.map(({ path, page, roles, mode, api }) => {
            const Page = APPOINTMENT_PAGES[page];
            return <Route key={path} path={path} element={<RequireSession roles={roles}><PanelContent>{API_MODE && !api ? <RealApiPendingPage title="Gestión pendiente de API" /> : <Page mode={mode} />}</PanelContent></RequireSession>} />;
          })}
          {CLINICAL_ROUTES.map(({ path, page, roles, mode, api }) => {
            const Page = API_MODE && api ? ({ClinicalListPage: ApiClinicalList, ClinicalCasePage: ApiClinicalCase, MyProgressPage: ApiMyProgress})[page] : CLINICAL_PAGES[page];
            return <Route key={path} path={path} element={<RequireSession roles={roles}><PanelContent>{API_MODE && !api ? <RealApiPendingPage title="Gestión pendiente de API" /> : <Page mode={mode} />}</PanelContent></RequireSession>} />;
          })}
          {COMPLETION_ROUTES.map(({ path, page, roles, api }) => {
            const Page = API_MODE && api ? ({CaseIndicationsPage: ApiCaseRecipes, MyIndicationsPage: ApiMyRecipes, RatingsPage, NotificationsPage: ApiNotificationsPage, ReportsPage})[page] : COMPLETION_PAGES[page];
            return <Route key={path} path={path} element={<RequireSession roles={roles}><PanelContent>{API_MODE && !api ? <RealApiPendingPage title="Módulo pendiente de API" /> : <Page key={session?.user.id} />}</PanelContent></RequireSession>} />;
          })}
          <Route path="/componentes" element={<SharedComponentsPreview />} />
        </Route>
        <Route path="/acceso-denegado" element={loading ? <BootstrapState /> : session ? layout : <Navigate to="/login" replace />}>
          <Route index element={<PanelContent><NavigationState forbidden /></PanelContent>} />
        </Route>
        <Route path="*" element={<div id="public-content" tabIndex={-1}><PanelContent>{loading ? <BootstrapState /> : <NavigationState />}</PanelContent></div>} />
      </Routes>
      </div>
    </div>
  );
}
