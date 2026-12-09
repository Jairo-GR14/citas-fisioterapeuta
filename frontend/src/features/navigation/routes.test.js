import assert from 'node:assert/strict';
import test from 'node:test';
import { homeForSession, masterLinksForSession, MASTER_ROUTES, PANEL_ROUTES, PENDING_CAPABILITIES, routeAccess, routeTitle } from './routes.js';

const roles = ['ADMINISTRADOR', 'RECEPCIONISTA', 'FISIOTERAPEUTA', 'PACIENTE'];

test('Mapa exacto de cuatro paneles y destino anónimo', () => {
  assert.equal(homeForSession(null), '/login');
  assert.equal(Object.keys(PANEL_ROUTES).length, 4);
});

for (const role of roles) {
  test(`${role}: bootstrap, anónimo, panel propio y tres paneles ajenos`, () => {
    const session = { user: { role } };
    assert.equal(homeForSession(session), `/panel/${role.toLowerCase()}`);
    assert.equal(routeAccess({ session, loading: true, role }), 'loading');
    assert.equal(routeAccess({ session: null, loading: true, role }), 'loading');
    assert.equal(routeAccess({ session: null, loading: false, role }), '/login');
    for (const target of roles) {
      assert.equal(routeAccess({ session, loading: false, role: target }), target === role ? 'allowed' : '/acceso-denegado');
    }
    assert.ok(PENDING_CAPABILITIES[role].length > 0);
    // A previous history entry does not change the guard's current identity.
    assert.equal(routeAccess({ session: null, loading: false, role }), '/login');
  });
}

const [A, R, F, P] = roles;
const expected = [
  ['/pacientes', [A, R, F], 'PatientListPage'],
  ['/pacientes/nuevo', [A, R], 'PatientFormPage', 'create'],
  ['/pacientes/:id', roles, 'PatientDetailPage'],
  ['/pacientes/:id/editar', [A, R], 'PatientFormPage', 'edit'],
  ['/pacientes/:id/desactivar', [A], 'PatientDeactivatePage'],
  ['/fisioterapeutas', roles, 'PhysiotherapistListPage'],
  ['/fisioterapeutas/nuevo', [A], 'PhysiotherapistFormPage', 'create'],
  ['/fisioterapeutas/:id', roles, 'PhysiotherapistDetailPage'],
  ['/fisioterapeutas/:id/editar', [A], 'PhysiotherapistFormPage', 'edit'],
  ['/fisioterapeutas/:id/horarios', roles, 'PhysiotherapistSchedulePage'],
  ['/servicios', roles, 'ServiceListPage'],
  ['/servicios/nuevo', [A], 'ServiceFormPage', 'create'],
  ['/servicios/:id', roles, 'ServiceDetailPage'],
  ['/servicios/:id/editar', [A], 'ServiceFormPage', 'edit'],
];

test('Contrato de rutas maestros: exports exactos, modos y sin rutas inventadas', () => {
  assert.equal(MASTER_ROUTES.length, expected.length);
  assert.equal(new Set(MASTER_ROUTES.map(({ path }) => path)).size, expected.length);
  for (const [path, allowed, page, mode] of expected) {
    const actual = MASTER_ROUTES.find((route) => route.path === path);
    assert.ok(actual);
    assert.deepEqual(actual.roles, allowed);
    assert.equal(actual.page, page);
    assert.equal(actual.mode, mode);
  }
});

for (const [path, allowed] of expected) {
  test(`${path}: matriz cuatro roles, anónimo, bootstrap y back después de logout`, () => {
    const route = MASTER_ROUTES.find((entry) => entry.path === path);
    for (const role of roles) {
      const session = { user: { role, patientId: 'patient-1' } };
      assert.equal(routeAccess({ session, roles: route.roles }), allowed.includes(role) ? 'allowed' : '/acceso-denegado');
      assert.equal(routeAccess({ session, loading: true, roles: route.roles }), 'loading');
    }
    assert.equal(routeAccess({ session: null, roles: route.roles }), '/login');
    assert.equal(routeAccess({ session: null, loading: true, roles: route.roles }), 'loading');
    assert.equal(routeAccess({ session: { user: { role: 'ADMIN' } }, roles: route.roles }), '/acceso-denegado');
  });
}

test('Paciente: Mi expediente usa identidad de sesión, nunca lista o edición', () => {
  const links = masterLinksForSession({ user: { role: P, patientId: 'patient-1' } });
  assert.deepEqual(links.map(({ to }) => to), ['/pacientes/patient-1', '/fisioterapeutas', '/servicios']);
  assert.equal(links[0].label, 'Mi expediente');
  assert.equal(masterLinksForSession({ user: { role: P, patientId: 'id/con espacio' } })[0].to, '/pacientes/id%2Fcon%20espacio');
  assert.ok(!masterLinksForSession({ user: { role: P } }).some(({ to }) => to.startsWith('/pacientes')));
  assert.deepEqual(masterLinksForSession(null), []);
  assert.deepEqual(masterLinksForSession({ user: { role: 'ADMIN' } }), []);
});

test('Menús A/R/F: solo listados habilitados; módulos futuros permanecen sin enlaces', () => {
  for (const role of [A, R, F]) {
    assert.deepEqual(masterLinksForSession({ user: { role } }).map(({ to }) => to), ['/pacientes', '/fisioterapeutas', '/servicios']);
    assert.ok(!PENDING_CAPABILITIES[role].includes('Pacientes asignados'));
    assert.ok(!PENDING_CAPABILITIES[role].includes('Registro de pacientes'));
    assert.ok(!PENDING_CAPABILITIES[role].includes('Servicios y precios'));
  }
  assert.ok(PENDING_CAPABILITIES[A].includes('Gestión de horarios'));
  assert.ok(PENDING_CAPABILITIES[R].includes('Agenda y disponibilidad'));
});

test('Detalle permite rol pero no decide propiedad, relación ni actividad: contrato de caso de uso', () => {
  const detail = MASTER_ROUTES.find(({ path }) => path === '/pacientes/:id');
  assert.equal(routeAccess({ session: { user: { role: P, patientId: 'patient-1' } }, roles: detail.roles }), 'allowed');
  assert.equal(routeAccess({ session: { user: { role: F } }, roles: detail.roles }), 'allowed');
  // Neither URL identity nor an actor argument can grant a denied write.
  const edit = MASTER_ROUTES.find(({ path }) => path === '/fisioterapeutas/:id/editar');
  assert.equal(routeAccess({ session: { user: { role: R } }, roles: edit.roles, actor: A, id: 'physio-1' }), '/acceso-denegado');
});

test('Títulos específicos; nuevo precede a detalle; rutas desconocidas no parecen paneles', () => {
  assert.equal(routeTitle('/pacientes/nuevo'), 'Nuevo paciente');
  assert.equal(routeTitle('/fisioterapeutas/nuevo'), 'Nuevo fisioterapeuta');
  assert.equal(routeTitle('/servicios/nuevo'), 'Nuevo servicio');
  assert.equal(routeTitle('/pacientes/patient-1/editar'), 'Editar paciente');
  assert.equal(routeTitle('/pacientes/patient-1/desactivar'), 'Desactivar paciente');
  assert.equal(routeTitle('/fisioterapeutas/physio-1/horarios'), 'Jornadas de referencia');
  assert.equal(routeTitle('/servicios/service-1/'), 'Detalle del servicio');
  assert.equal(routeTitle('/panel/paciente'), 'Mi panel');
  assert.equal(routeTitle('/panel/desconocido'), 'Página no encontrada');
  assert.equal(routeTitle('/login'), 'Iniciar sesión');
  assert.equal(routeTitle('/registro'), 'Crear cuenta');
  assert.equal(routeTitle('/perfil'), 'Mi perfil');
  assert.equal(routeTitle('/recuperar-contrasena'), 'Recuperar contraseña');
  assert.equal(routeTitle('/restablecer-contrasena'), 'Restablecer contraseña');
  assert.equal(routeTitle('/contacto-prioritario/'), 'Contacto prioritario');
  assert.equal(routeTitle('/reportes'), 'Reportes');
  assert.equal(routeTitle('/ruta-inexistente'), 'Página no encontrada');
});
