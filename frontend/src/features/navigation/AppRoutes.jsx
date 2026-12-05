import { useEffect, useRef, useState } from 'react';
import { Link, matchPath, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider.jsx';
import { LoginPage } from '../auth/LoginPage.jsx';
import { DashboardPage } from '../dashboard/DashboardPage.jsx';
import {
  PatientListPage, PatientDetailPage, PatientFormPage, PatientDeactivatePage,
  PhysiotherapistListPage, PhysiotherapistDetailPage, PhysiotherapistFormPage, PhysiotherapistSchedulePage,
  ServiceListPage, ServiceDetailPage, ServiceFormPage,
} from '../masters/index.js';
import { ROLE_CATALOG } from '../../domain/roles.js';
import { AppointmentListPage, AgendaPage, AppointmentDetailPage, AppointmentFormPage } from '../appointments/AppointmentPages.jsx';
import { ClinicalListPage, ClinicalCasePage, MyProgressPage } from '../clinical/ClinicalPages.jsx';
import { CaseIndicationsPage, MyIndicationsPage, RatingsPage, NotificationsPage, ReportsPage } from '../completion/CompletionPages.jsx';
import { Badge, Button, PageState, SharedComponentsPreview } from '../../shared/ui/index.js';
import { homeForSession, masterLinksForSession, appointmentLinksForSession, clinicalLinksForSession, completionLinksForSession, MASTER_ROUTES, APPOINTMENT_ROUTES, CLINICAL_ROUTES, COMPLETION_ROUTES, PANEL_ROUTES, PENDING_CAPABILITIES, routeAccess, routeTitle } from './routes.js';
import './navigation.css';

function BootstrapState() {
  return <div className="nav-state" role="status"><PageState kind="loading" title="Preparando la sesión" description="Consultando la sesión de demostración en memoria." /></div>;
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
  const pendingEntries = (PENDING_CAPABILITIES[role] ?? []).filter((item) => !newlyEnabled.has(item));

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
            {masterLinksForSession(session).map(({ to, label, icon }) => <NavLink key={to} to={to}><span className="material-icons" aria-hidden="true">{icon}</span>{label}</NavLink>)}
            {appointmentLinksForSession(session).map(({ to, label, icon }) => <NavLink key={to} to={to}><span className="material-icons" aria-hidden="true">{icon}</span>{label}</NavLink>)}
            {clinicalLinksForSession(session).map(({ to, label, icon }) => <NavLink key={to} to={to}><span className="material-icons" aria-hidden="true">{icon}</span>{label}</NavLink>)}
            {completionLinksForSession(session).map(({ to, label, icon }) => <NavLink key={to} to={to}><span className="material-icons" aria-hidden="true">{icon}</span>{label}</NavLink>)}
            <NavLink to="/componentes"><span className="material-icons" aria-hidden="true">widgets</span>Catálogo de interfaz</NavLink>
          </nav>
          <section aria-labelledby="pending-capabilities-title" className="nav-pending">
            <h2 id="pending-capabilities-title">Próximos módulos</h2>
            <p>Módulos adicionales o funcionalidades que todavía requieren API real.</p>
            <ul>{pendingEntries.map((label) => <li key={label}><span>{label}</span><Badge>Pendiente</Badge></li>)}
              <li><span>API Django y persistencia real</span><Badge>Pendiente</Badge></li></ul>
          </section>
          <div className="nav-logout">
            <Button variant="secondary" disabled={loggingOut} aria-busy={loggingOut} onClick={onLogout}>{loggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</Button>
            <p>Sesión y cambios solo en memoria. Cerrar sesión conserva los cambios ficticios; recargar restablece los datos y cierra la sesión.</p>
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
    document.title = `${routeTitle(location.pathname)} · FisioWeb`;
    (document.getElementById('navigation-content') ?? document.getElementById('public-content') ?? document.getElementById('navigation-route-start'))?.focus();
  }, [location.pathname]);

  return (
    <div className="nav-app">
      <a className="ui-skip-link" href={loading ? '#navigation-route-start' : hasLayout ? '#navigation-content' : '#public-content'}>Saltar al contenido principal</a>
      <div className="nav-demo-banner"><strong>Demostración mock</strong><span>Datos ficticios · Sin conexión a Django ni a una API · Guardas solo de interfaz</span><span>Cambios en memoria hasta recargar · Altas sin acceso nuevo ni envío de credenciales</span></div>
      {loggingOut && <p className="nav-operation" role="status">Cerrando sesión de demostración…</p>}
      {logoutError && <div className="nav-operation" role="alert">{logoutError} <Button variant="secondary" onClick={() => setLogoutError('')}>Cerrar aviso</Button></div>}
      <div id="navigation-route-start" tabIndex={-1}>
      <Routes>
        <Route path="/" element={<div id="public-content" tabIndex={-1}><PanelContent><SessionRedirect /></PanelContent></div>} />
        <Route path="/login" element={<div id="public-content" tabIndex={-1}><LoginRoute /></div>} />
        <Route element={<RequireSession>{layout}</RequireSession>}>
          {Object.entries(PANEL_ROUTES).map(([role, path]) => <Route key={role} path={path} element={<RequireSession role={role}><PanelContent><DashboardPage /></PanelContent></RequireSession>} />)}
          {MASTER_ROUTES.map(({ path, page, roles, mode }) => {
            const Page = MASTER_PAGES[page];
            return <Route key={path} path={path} element={<RequireSession roles={roles}><PanelContent><Page mode={mode} /></PanelContent></RequireSession>} />;
          })}
          {APPOINTMENT_ROUTES.map(({ path, page, roles, mode }) => {
            const Page = APPOINTMENT_PAGES[page];
            return <Route key={path} path={path} element={<RequireSession roles={roles}><PanelContent><Page mode={mode} /></PanelContent></RequireSession>} />;
          })}
          {CLINICAL_ROUTES.map(({ path, page, roles, mode }) => {
            const Page = CLINICAL_PAGES[page];
            return <Route key={path} path={path} element={<RequireSession roles={roles}><PanelContent><Page mode={mode} /></PanelContent></RequireSession>} />;
          })}
          {COMPLETION_ROUTES.map(({ path, page, roles }) => {
            const Page = COMPLETION_PAGES[page];
            return <Route key={path} path={path} element={<RequireSession roles={roles}><PanelContent><Page /></PanelContent></RequireSession>} />;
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
