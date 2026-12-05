import assert from 'node:assert/strict';
import test from 'node:test';
import { CLINICAL_ROUTES, clinicalLinksForSession, routeAccess, routeTitle } from '../src/features/navigation/routes.js';

const roles = ['ADMINISTRADOR', 'RECEPCIONISTA', 'FISIOTERAPEUTA', 'PACIENTE'];
const expected = [
  ['/clinica', ['FISIOTERAPEUTA'], 'ClinicalListPage'],
  ['/clinica/citas/:appointmentId', ['FISIOTERAPEUTA'], 'ClinicalCasePage'],
  ['/mi-progreso', ['PACIENTE'], 'MyProgressPage'],
];
test('tres rutas clínicas con acceso limitado por rol y sin rutas duplicadas', () => {
  assert.equal(CLINICAL_ROUTES.length, 3);
  assert.equal(new Set(CLINICAL_ROUTES.map((r) => r.path)).size, 3);
  for (const [path, allowed, page] of expected) {
    const route = CLINICAL_ROUTES.find((r) => r.path === path);
    assert.ok(route); assert.equal(route.page, page); assert.deepEqual(route.roles, allowed);
    for (const role of roles) {
      const access = routeAccess({ session: { user: { role } }, roles: allowed });
      assert.equal(access, allowed.includes(role) ? 'allowed' : '/acceso-denegado');
    }
    assert.equal(routeAccess({ session: null, roles: allowed }), '/login');
  }
});
test('menú clínico no se muestra a recepción/administración ni expone el expediente', () => {
  for (const role of ['ADMINISTRADOR', 'RECEPCIONISTA']) {
    assert.deepEqual(clinicalLinksForSession({ user: { role } }), []);
  }
  assert.deepEqual(clinicalLinksForSession({ user: { role: 'FISIOTERAPEUTA' } }).map((x) => x.to), ['/clinica']);
  assert.deepEqual(clinicalLinksForSession({ user: { role: 'PACIENTE' } }).map((x) => x.to), ['/mi-progreso']);
});
test('títulos de rutas clínicas dinámicas se reconocen y no conceden permisos por sí solos', () => {
  assert.equal(routeTitle('/clinica'), 'Atención clínica');
  assert.equal(routeTitle('/clinica/citas/appointment-3'), 'Consulta y seguimiento');
  assert.equal(routeTitle('/mi-progreso'), 'Mi progreso');
});
