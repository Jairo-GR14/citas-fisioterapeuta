import { ROLES } from '../../domain/roles.js';

export const PANEL_ROUTES = Object.freeze({
  [ROLES.ADMINISTRADOR]: '/panel/administrador',
  [ROLES.RECEPCIONISTA]: '/panel/recepcionista',
  [ROLES.FISIOTERAPEUTA]: '/panel/fisioterapeuta',
  [ROLES.PACIENTE]: '/panel/paciente',
});

export function homeForSession(session) {
  return session ? (PANEL_ROUTES[session.user?.role] ?? '/acceso-denegado') : '/login';
}

export function routeAccess({ session, loading, role, roles }) {
  if (loading) return 'loading';
  if (!session) return '/login';
  if (!PANEL_ROUTES[session.user?.role]) return '/acceso-denegado';
  if (role && session.user.role !== role) return '/acceso-denegado';
  if (roles && !roles.includes(session.user.role)) return '/acceso-denegado';
  return 'allowed';
}

const ALL = Object.freeze(Object.values(ROLES));
const MANAGEMENT = Object.freeze([ROLES.ADMINISTRADOR, ROLES.RECEPCIONISTA]);
const ADMIN = Object.freeze([ROLES.ADMINISTRADOR]);
const PATIENT_READERS = Object.freeze([...MANAGEMENT, ROLES.FISIOTERAPEUTA]);

// Route guards only check capabilities. Resource visibility/ownership belongs to use cases.
export const MASTER_ROUTES = Object.freeze([
  { path: '/pacientes', page: 'PatientListPage', roles: PATIENT_READERS, api: true, title: 'Pacientes' },
  { path: '/pacientes/nuevo', page: 'PatientFormPage', mode: 'create', roles: MANAGEMENT, api: true, title: 'Nuevo paciente' },
  { path: '/pacientes/:id', page: 'PatientDetailPage', roles: ALL, api: true, title: 'Expediente del paciente' },
  { path: '/pacientes/:id/editar', page: 'PatientFormPage', mode: 'edit', roles: MANAGEMENT, api: true, title: 'Editar paciente' },
  { path: '/pacientes/:id/desactivar', page: 'PatientDeactivatePage', roles: ADMIN, api: true, title: 'Desactivar paciente' },
  { path: '/fisioterapeutas', page: 'PhysiotherapistListPage', roles: ALL, api: true, title: 'Fisioterapeutas' },
  { path: '/fisioterapeutas/nuevo', page: 'PhysiotherapistFormPage', mode: 'create', roles: ADMIN, api: true, title: 'Nuevo fisioterapeuta' },
  { path: '/fisioterapeutas/:id', page: 'PhysiotherapistDetailPage', roles: ALL, api: true, title: 'Perfil del fisioterapeuta' },
  { path: '/fisioterapeutas/:id/editar', page: 'PhysiotherapistFormPage', roles: ADMIN, api: true, title: 'Editar fisioterapeuta', mode: 'edit' },
  { path: '/fisioterapeutas/:id/horarios', page: 'PhysiotherapistSchedulePage', roles: ALL, api: true, title: 'Jornadas de referencia' },
  { path: '/servicios', page: 'ServiceListPage', api: true, roles: ALL, title: 'Servicios y precios' },
  { path: '/servicios/nuevo', page: 'ServiceFormPage', api: true, mode: 'create', roles: ADMIN, title: 'Nuevo servicio' },
  { path: '/servicios/:id', page: 'ServiceDetailPage', api: true, roles: ALL, title: 'Detalle del servicio' },
  { path: '/servicios/:id/editar', page: 'ServiceFormPage', api: true, mode: 'edit', roles: ADMIN, title: 'Editar servicio' },
].map(Object.freeze));


// Citas y agenda: rutas nuevas, sin alterar el contrato exacto de módulos maestros.
export const APPOINTMENT_ROUTES = Object.freeze([
  { path: '/citas', page: 'AppointmentListPage', roles: ALL, api: true, title: 'Citas' },
  { path: '/agenda', page: 'AgendaPage', roles: ALL, api: true, title: 'Agenda por día' },
  { path: '/citas/nueva', page: 'AppointmentFormPage', mode: 'create', roles: [ROLES.ADMINISTRADOR, ROLES.RECEPCIONISTA, ROLES.PACIENTE], api: true, title: 'Agendar cita' },
  { path: '/citas/:id', page: 'AppointmentDetailPage', roles: ALL, api: true, title: 'Detalle de cita' },
  { path: '/citas/:id/reprogramar', page: 'AppointmentFormPage', mode: 'reschedule', roles: [ROLES.ADMINISTRADOR, ROLES.RECEPCIONISTA, ROLES.PACIENTE], api: true, title: 'Reprogramar cita' },
].map(Object.freeze));
// Clinical access: only the assigned physiotherapist may open a clinical case;
// the patient only sees their own non-diagnostic follow-up.
export const CLINICAL_ROUTES = Object.freeze([
  { path: '/clinica', page: 'ClinicalListPage', api: true, roles: [ROLES.FISIOTERAPEUTA], title: 'Atención clínica' },
  { path: '/clinica/citas/:appointmentId', page: 'ClinicalCasePage', api: true, roles: [ROLES.FISIOTERAPEUTA], title: 'Consulta y seguimiento' },
  { path: '/mi-progreso', page: 'MyProgressPage', api: true, roles: [ROLES.PACIENTE], title: 'Mi progreso' },
].map(Object.freeze));
export const COMPLETION_ROUTES = Object.freeze([
  { path: '/indicaciones/citas/:appointmentId', page: 'CaseIndicationsPage', api: true, roles: [ROLES.FISIOTERAPEUTA], title: 'Indicaciones y recetas' },
  { path: '/mis-indicaciones', page: 'MyIndicationsPage', api: true, roles: [ROLES.PACIENTE], title: 'Mis indicaciones' },
  { path: '/mis-calificaciones', page: 'RatingsPage', api: true, roles: [ROLES.PACIENTE], title: 'Calificar atención' },
  { path: '/notificaciones', page: 'NotificationsPage', api: true, roles: ALL, title: 'Notificaciones' },
  { path: '/reportes', page: 'ReportsPage', api: true, roles: [ROLES.ADMINISTRADOR], title: 'Reportes' },
].map(Object.freeze));
export function completionLinksForSession(session) {
  const role = session?.user?.role;
  if (!PANEL_ROUTES[role]) return [];
  const links = [{ to: '/notificaciones', label: 'Notificaciones', icon: 'notifications' }];
  if (role === ROLES.ADMINISTRADOR) links.push({ to: '/reportes', label: 'Reportes', icon: 'bar_chart' });
  if (role === ROLES.PACIENTE) links.push({ to: '/mis-indicaciones', label: 'Mis indicaciones', icon: 'description' },
    { to: '/mis-calificaciones', label: 'Calificar atención', icon: 'star_rate' });
  return links;
}
export function clinicalLinksForSession(session) {
  if (session?.user?.role === ROLES.FISIOTERAPEUTA) return [{ to: '/clinica', label: 'Atención clínica', icon: 'healing' }];
  if (session?.user?.role === ROLES.PACIENTE) return [{ to: '/mi-progreso', label: 'Mi progreso', icon: 'monitor_heart' }];
  return [];
}

export function appointmentLinksForSession(session) {
  if (!PANEL_ROUTES[session?.user?.role]) return [];
  const own = session.user.role === ROLES.PACIENTE;
  return [{ to: '/citas', label: own ? 'Mis citas' : 'Citas', icon: 'event_note' },
    { to: '/agenda', label: own ? 'Mi agenda' : 'Agenda diaria', icon: 'calendar_month' }];
}

export function masterLinksForSession(session) {
  const role = session?.user?.role;
  if (!PANEL_ROUTES[role]) return [];
  const links = [];
  if (role === ROLES.PACIENTE) {
    if (session.user.patientId) links.push({ to: `/pacientes/${encodeURIComponent(session.user.patientId)}`, label: 'Mi expediente', icon: 'folder_shared' });
  } else {
    links.push({ to: '/pacientes', label: role === ROLES.FISIOTERAPEUTA ? 'Pacientes asignados' : 'Pacientes', icon: 'folder_shared' });
  }
  return [...links,
    { to: '/fisioterapeutas', label: 'Fisioterapeutas', icon: 'groups' },
    { to: '/servicios', label: 'Servicios y precios', icon: 'medical_services' },
  ];
}

export const FEATURE_ROUTES = Object.freeze([...MASTER_ROUTES, ...APPOINTMENT_ROUTES, ...CLINICAL_ROUTES, ...COMPLETION_ROUTES]);
function featureRoute(pathname) {
  return FEATURE_ROUTES.find(({ path }) => new RegExp(`^${path.replace(/:[^/]+/g, '[^/]+')}/?$`).test(pathname));
}

export function featureLinksForSession(session, mode) {
  const links = [...masterLinksForSession(session), ...appointmentLinksForSession(session),
    ...clinicalLinksForSession(session), ...completionLinksForSession(session)];
  if (mode === 'mock') return links;
  if (mode !== 'api') return [];
  return links.filter(({ to }) => featureRoute(to)?.api === true);
}

export function routeTitle(pathname) {
  const fixed = { '/login': 'Iniciar sesión', '/registro': 'Crear cuenta', '/perfil': 'Mi perfil', '/recuperar-contrasena': 'Recuperar contraseña', '/restablecer-contrasena': 'Restablecer contraseña', '/contacto-prioritario': 'Contacto prioritario', '/componentes': 'Catálogo de interfaz', '/acceso-denegado': 'Acceso denegado' };
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (Object.hasOwn(fixed, normalized)) return fixed[normalized];
  if (Object.values(PANEL_ROUTES).includes(pathname)) return 'Mi panel';
  return featureRoute(pathname)?.title ?? 'Página no encontrada';
}

// Inventario informativo; no concede permisos ni crea módulos de negocio.
export const PENDING_CAPABILITIES = Object.freeze({
  [ROLES.ADMINISTRADOR]: ['Usuarios y roles', 'Gestión de horarios', 'Agenda', 'Reportes'],
  [ROLES.RECEPCIONISTA]: ['Agenda y disponibilidad', 'Agendar citas', 'Confirmar, reprogramar y cancelar'],
  [ROLES.FISIOTERAPEUTA]: ['Agenda propia', 'Indicaciones y recetas'],
  [ROLES.PACIENTE]: ['Reservar una cita', 'Mis citas', 'Mis indicaciones', 'Calificar atención'],
});
