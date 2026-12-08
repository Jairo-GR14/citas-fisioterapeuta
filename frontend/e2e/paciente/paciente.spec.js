import { test, expect } from '@playwright/test';
import {
  api, login, selectLabeled, expectSafeError, noPrivateMarkers, PASSWORD, USERNAME,
} from './fixtures.js';

let createdAppointmentId = null;
test.describe.configure({ mode: 'serial' });

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status === 'passed' && !page.isClosed()) {
    await testInfo.attach('captura-paciente', {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    });
  }
});

// 01–05 · Autenticación y dashboard

test('[AUT-01] login incorrecto no crea sesión', async ({ page }) => {
  await page.goto('/login');
  await page.locator('input[name="username"]').fill(USERNAME);
  await page.locator('input[name="password"]').fill('QA-password-incorrecta-041d3e4');
  const responsePromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/v1/auth/login/' && response.request().method() === 'POST'
  );
  await page.locator('button[type="submit"]').click();
  const response = await responsePromise;
  expect(response.status()).toBe(401);
  const result = await api(page, '/api/v1/auth/me/');
  expect(result.status).toBe(401);
  expect(result.body?.error?.code).toBe('UNAUTHENTICATED');
  await expect(page.locator('form [role="alert"]')).toBeVisible();
});

test('[AUT-02] login correcto reconoce rol y expediente PACIENTE', async ({ page }) => {
  await login(page);
  await expect(page).toHaveURL(/\/panel\/paciente$/);
});

test('[AUT-03] sesión persiste al recargar el panel', async ({ page }) => {
  await login(page);
  await page.reload();
  const result = await api(page, '/api/v1/auth/me/');
  expect(result.status).toBe(200);
  expect(result.body.user.username).toBe(USERNAME);
  expect(result.body.user.role).toBe('PACIENTE');
  await expect(page).toHaveURL(/\/panel\/paciente$/);
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
});

test('[AUT-04] dashboard usa métricas API del paciente A', async ({ page }) => {
  await login(page);
  const result = await api(page, '/api/v1/dashboard/');
  expect(result.status).toBe(200);
  expect(result.body.mode).toBe('api');
  expect(result.body.role).toBe('PACIENTE');
  expect(String(result.body.userId)).toBe('1');
  const metric = id => result.body.metrics?.find(item => item.id === id)?.value;
  expect(metric('citas_pendientes')).toBe(2);
  expect(metric('citas_completadas')).toBe(2);
  expect(result.body.appointments).toHaveLength(2);
  expect(result.body.appointments.every(item => item.patientId === '1')).toBe(true);
  expect(['4', '6']).toContain(String(result.body.nextAppointment?.id));
  await expect(page.locator('h2').filter({ hasText: 'Citas pendientes' }).first()).toBeVisible();
});

test('[AUT-05] logout invalida sesión y permite reingreso', async ({ page }) => {
  await login(page);
  const logoutPromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/v1/auth/logout/' && response.request().method() === 'POST'
  );
  await page.locator('.nav-logout button').click();
  const logout = await logoutPromise;
  expect(logout.status()).toBe(200);
  await expect(page).toHaveURL(/\/login$/);
  expect((await api(page, '/api/v1/auth/me/')).status).toBe(401);
  await login(page);
});

// 06–08 · Expediente

test('[PER-01] paciente abre su expediente', async ({ page }) => {
  await login(page);
  await page.goto('/panel/paciente');
  await page.locator('nav a[href="/pacientes/1"]').click();
  await expect(page).toHaveURL(/\/pacientes\/1$/);
  await expect(page.locator('dl.masters-details')).toBeVisible();
});

test('[PER-02] expediente devuelve los datos propios del fixture A', async ({ page }) => {
  await login(page);
  await page.goto('/pacientes/1');
  const result = await api(page, '/api/v1/pacientes/1/');
  expect(result.status).toBe(200);
  const item = result.body.item;
  expect(String(item.id)).toBe('1');
  expect(item.nombre).toBe('Paciente QA');
  expect(item.apellidos).toBe('A');
  expect(item.username).toBe(USERNAME);
  expect(item.email).toBe('qa.paciente@example.invalid');
  expect(item.fecha_nacimiento).toBe('1991-02-12');
  expect(item.direccion).toBe('Domicilio ficticio QA A');
  expect(item.contacto_emergencia).toBe('Contacto ficticio QA A');
  expect(item.activo).toBe(true);
  await expect(page.locator('dl.masters-details')).toContainText('qa.paciente@example.invalid');
});

test('[PER-03] expediente B no se revela a paciente A', async ({ page }) => {
  await login(page);
  const result = await api(page, '/api/v1/pacientes/2/');
  expectSafeError(result, [404], ['NOT_FOUND']);
  await page.goto('/pacientes/2');
  await expect(page.locator('dl.masters-details')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('Paciente QA B');
});

// 09–17 · Citas

test('[CIT-01] disponibilidad coincide con servicio, profesional y fecha', async ({ page }) => {
  await login(page);
  await page.goto('/citas/nueva');
  await selectLabeled(page, 'form.appointments-booking-form', 'Fecha', '2026-12-21');
  await selectLabeled(page, 'form.appointments-booking-form', 'Fisioterapeuta', '1');
  await selectLabeled(page, 'form.appointments-booking-form', 'Servicio', '1');
  await selectLabeled(page, 'form.appointments-booking-form', 'Motivo de consulta', '1');
  const result = await api(page, '/api/v1/citas/disponibilidad/?servicio_id=1&fisioterapeuta_id=1&fecha=2026-12-21');
  expect(result.status).toBe(200);
  expect(result.body.ok).toBe(true);
  expect(result.body.date).toBe('2026-12-21');
  expect(result.body.durationMinutes).toBe(45);
  expect(result.body.servicio).toBe('QA Paciente Sesion 45');
  expect(result.body.items).toEqual(expect.arrayContaining(['14:00']));
  const hour = page.locator('form.appointments-booking-form label').filter({ hasText: /^Hora disponible/ }).locator('select');
  await expect(hour.locator('option[value="14:00"]')).toHaveCount(1);
});

test('[CIT-02] catálogo presenta precios y duraciones exactos', async ({ page }) => {
  await login(page);
  await page.goto('/servicios');
  const result = await api(page, '/api/v1/servicios/');
  expect(result.status).toBe(200);
  expect(result.body.items).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: '1', nombre: 'QA Paciente Sesion 45', precioBaseCents: 35025, duracion_minutos: 45, activo: true }),
    expect.objectContaining({ id: '2', nombre: 'QA Paciente Sesion 60', precioBaseCents: 48000, duracion_minutos: 60, activo: true }),
  ]));
  await expect(page.locator('tbody')).toContainText('QA Paciente Sesion 45');
  await expect(page.locator('tbody')).toContainText('QA Paciente Sesion 60');
});

test('[CIT-03] reserva propia crea una sola cita QA', async ({ page }) => {
  await login(page);
  await page.goto('/citas/nueva');
  await selectLabeled(page, 'form.appointments-booking-form', 'Fecha', '2026-12-21');
  await selectLabeled(page, 'form.appointments-booking-form', 'Fisioterapeuta', '1');
  await selectLabeled(page, 'form.appointments-booking-form', 'Servicio', '1');
  await selectLabeled(page, 'form.appointments-booking-form', 'Motivo de consulta', '1');
  const hour = page.locator('form.appointments-booking-form label').filter({ hasText: /^Hora disponible/ }).locator('select');
  await expect(hour.locator('option[value="14:00"]')).toHaveCount(1);
  await hour.selectOption('14:00');
  const postPromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/v1/citas/' && response.request().method() === 'POST'
  );
  await page.locator('form.appointments-booking-form button[type="submit"]').click();
  const response = await postPromise;
  expect(response.status()).toBe(201);
  const body = await response.json();
  const item = body.item;
  expect(item.patientId).toBe('1');
  expect(item.physiotherapistId).toBe('1');
  expect(item.serviceId).toBe('1');
  expect(item.date).toBe('2026-12-21');
  expect(item.time).toBe('14:00');
  expect(item.status).toBe('PROGRAMADA');
  expect(item.estimatedCostCents).toBe(35025);
  expect(item.duracion_minutos).toBe(45);
  createdAppointmentId = String(item.id);
  expect(createdAppointmentId).toMatch(/^[1-9]\d*$/);
  await expect(page).toHaveURL(new RegExp(`/citas/${createdAppointmentId}$`));
});

test('[CIT-04] listado muestra la reserva y excluye citas ajenas', async ({ page }) => {
  await login(page);
  expect(createdAppointmentId, 'CIT-03 debe crear la cita antes de CIT-04').toBeTruthy();
  await page.goto('/citas');
  const result = await api(page, '/api/v1/citas/');
  expect(result.status).toBe(200);
  expect(result.body.items.some(item => String(item.id) === createdAppointmentId)).toBe(true);
  expect(result.body.items.every(item => String(item.patientId) === '1')).toBe(true);
  expect(result.body.items.map(item => String(item.id))).not.toEqual(expect.arrayContaining(['3', '5', '8']));
  await expect(page.locator('.appointments-table')).toContainText(createdAppointmentId);
});

test('[CIT-05] detalle de la reserva persiste después de recargar', async ({ page }) => {
  await login(page);
  expect(createdAppointmentId).toBeTruthy();
  await page.goto(`/citas/${createdAppointmentId}`);
  await page.reload();
  const result = await api(page, `/api/v1/citas/${createdAppointmentId}/`);
  expect(result.status).toBe(200);
  expect(String(result.body.item.id)).toBe(createdAppointmentId);
  expect(result.body.item.patientId).toBe('1');
  expect(result.body.item.status).toBe('PROGRAMADA');
  await expect(page.locator('dl.appointments-details')).toBeVisible();
});

test('[CIT-06] detalle de cita B5 no revela información', async ({ page }) => {
  await login(page);
  const result = await api(page, '/api/v1/citas/5/');
  expectSafeError(result, [403, 404], ['FORBIDDEN', 'NOT_FOUND']);
  await page.goto('/citas/5');
  await expect(page.locator('dl.appointments-details')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('Paciente QA B');
});

test('[CIT-07] PATCH sobre citas B5 y B8 se rechaza', async ({ page }) => {
  await login(page);
  const reschedule = await api(page, '/api/v1/citas/5/', 'PATCH', { date: '2026-12-22', time: '15:00' });
  const cancel = await api(page, '/api/v1/citas/8/estado/', 'PATCH', { estado: 'CANCELADA', motivo_cancelacion: 'cambio_horario' });
  expectSafeError(reschedule, [403, 404], ['FORBIDDEN', 'NOT_FOUND']);
  expectSafeError(cancel, [403, 404], ['FORBIDDEN', 'NOT_FOUND']);
});

test('[CIT-08] paciente puede cancelar su cita A4 con motivo', async ({ page }) => {
  await login(page);
  await page.goto('/citas/4');
  await expect(page.locator('dl.appointments-details')).toBeVisible();
  await selectLabeled(page, '.appointments-actions', 'Motivo de cancelación', 'cambio_horario');
  page.once('dialog', dialog => dialog.accept());
  const patchPromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/v1/citas/4/estado/' && response.request().method() === 'PATCH'
  );
  await page.locator('.appointments-actions button').filter({ hasText: 'Cancelar cita' }).click();
  const response = await patchPromise;
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.item.status).toBe('CANCELADA');
  const reread = await api(page, '/api/v1/citas/4/');
  expect(reread.status).toBe(200);
  expect(reread.body.item.status).toBe('CANCELADA');
});

test('[CIT-09] cita finalizada A1 no se puede cancelar', async ({ page }) => {
  await login(page);
  const before = await api(page, '/api/v1/citas/1/');
  expect(before.status).toBe(200);
  expect(before.body.item.status).toBe('FINALIZADA');
  const result = await api(page, '/api/v1/citas/1/estado/', 'PATCH', { estado: 'CANCELADA', motivo_cancelacion: 'cambio_horario' });
  expectSafeError(result, [409], ['CONFLICT']);
  const after = await api(page, '/api/v1/citas/1/');
  expect(after.body.item.status).toBe('FINALIZADA');
});

// 18–23 · Seguimiento clínico

test('[CLI-01] consulta tratamientos propios', async ({ page }) => {
  await login(page);
  await page.goto('/mi-progreso');
  const result = await api(page, '/api/v1/pacientes/me/seguimiento/');
  expect(result.status).toBe(200);
  expect(result.body.treatments.map(item => String(item.id)).sort()).toEqual(['1', '2']);
  expect(result.body.treatments.every(item => item.activo && item.fecha_inicio === '2026-12-04' && item.fecha_fin === '2026-12-11')).toBe(true);
  await expect(page.locator('.clinical-record-list li')).toHaveCount(2);
});

test('[CLI-02] historial y progreso propio conserva dolor y avances', async ({ page }) => {
  await login(page);
  await page.goto('/mi-progreso');
  const result = await api(page, '/api/v1/pacientes/me/seguimiento/');
  expect(result.status).toBe(200);
  expect(result.body.items).toHaveLength(2);
  expect(result.body.items.every(item => item.nivel_dolor === 3 && item.fecha === '2026-12-04' && item.avances === 'Avances QA')).toBe(true);
  await expect(page.locator('.clinical-timeline li')).toHaveCount(2);
});

test('[CLI-03] consulta indicaciones propias', async ({ page }) => {
  await login(page);
  await page.goto('/mis-indicaciones');
  const result = await api(page, '/api/v1/recetas/me/');
  expect(result.status).toBe(200);
  expect(result.body.items.map(item => String(item.id)).sort()).toEqual(['1', '2']);
  expect(result.body.items.every(item => item.ejercicios === 'Ejercicios QA simulados' && item.frecuencia === 'Solo para pruebas')).toBe(true);
  await expect(page.locator('.clinical-record-list li')).toHaveCount(2);
});

test('[CLI-04] endpoints clínicos de B se deniegan sin filtrar datos', async ({ page }) => {
  await login(page);
  const routes = [
    '/api/v1/consultas/3/',
    '/api/v1/consultas/3/tratamientos/',
    '/api/v1/tratamientos/3/',
    '/api/v1/consultas/3/progreso/',
    '/api/v1/recetas/3/',
  ];
  for (const route of routes) {
    const result = await api(page, route);
    expectSafeError(result, [403, 404], ['FORBIDDEN', 'NOT_FOUND']);
  }
  await page.goto('/clinica/citas/3');
  await expect(page.locator('body')).not.toContainText('Paciente QA B');
  await page.goto('/indicaciones/citas/3');
  await expect(page.locator('body')).not.toContainText('Paciente QA B');
});

test('[CLI-05] PACIENTE no puede editar tratamiento, progreso ni receta', async ({ page }) => {
  await login(page);
  await page.goto('/mi-progreso');
  await expect(page.locator('.clinical-page form, .clinical-page input, .clinical-page textarea, .clinical-page select, .clinical-page button[type="submit"]')).toHaveCount(0);
  const treatment = await api(page, '/api/v1/tratamientos/1/');
  const progress = await api(page, '/api/v1/consultas/1/progreso/');
  const recipe = await api(page, '/api/v1/recetas/1/');
  expect(treatment.status).toBe(200);
  expect(progress.status).toBe(200);
  expect(recipe.status).toBe(200);
  const attempts = [
    await api(page, '/api/v1/tratamientos/1/', 'PATCH', { objetivo: 'No autorizado QA', expectedRevision: treatment.body.item.revision }),
    await api(page, '/api/v1/consultas/1/progreso/', 'PATCH', { movilidad: 'No autorizado QA', expectedRevision: progress.body.item.revision }),
    await api(page, '/api/v1/recetas/1/', 'PATCH', { indicaciones: 'No autorizado QA', fecha_actualizacion: recipe.body.item.fecha_actualizacion }),
  ];
  for (const result of attempts) expectSafeError(result, [403], ['FORBIDDEN']);
});

test('[CLI-06] observaciones privadas no aparecen en pantallas ni cuerpos', async ({ page }) => {
  await login(page);
  const routes = [
    '/api/v1/pacientes/me/seguimiento/', '/api/v1/recetas/me/',
    '/api/v1/consultas/1/', '/api/v1/tratamientos/1/',
    '/api/v1/consultas/1/progreso/', '/api/v1/recetas/1/',
  ];
  const values = [];
  for (const route of routes) {
    const result = await api(page, route);
    expect(result.status).toBe(200);
    noPrivateMarkers(result.body);
    values.push(result.body);
  }
  expect(values[2].item.clinicalNotesRestricted).toBe(true);
  for (const key of ['observaciones', 'diagnostico', 'valoracionInicial', 'informacionAtencion']) {
    expect(values[2].item).not.toHaveProperty(key);
  }
  expect(values[4].item).not.toHaveProperty('observaciones');
  await page.goto('/mi-progreso');
  await expect(page.locator('body')).not.toContainText('QA_PRIV_');
  await page.goto('/mis-indicaciones');
  await expect(page.locator('body')).not.toContainText('QA_PRIV_');
});

// 24–31 · Notificaciones y calificaciones

test('[COM-01] listado de notificaciones pertenece solo a A', async ({ page }) => {
  await login(page);
  await page.goto('/notificaciones');
  const result = await api(page, '/api/v1/notificaciones/');
  expect(result.status).toBe(200);
  expect(result.body.role).toBe('PACIENTE');
  expect(String(result.body.userId)).toBe('1');
  expect(result.body.items).toHaveLength(15);
  expect(result.body.items.map(item => String(item.id))).not.toEqual(expect.arrayContaining(['17', '19', '21', '23', '27', '29', '39']));
});

test('[COM-02] marcar una notificación propia como leída', async ({ page }) => {
  await login(page);
  await page.goto('/notificaciones');
  const result = await api(page, '/api/v1/notificaciones/3/leer/', 'POST', {});
  expect(result.status).toBe(200);
  const reread = await api(page, '/api/v1/notificaciones/');
  const item = reread.body.items.find(value => String(value.id) === '3');
  expect(item?.leida).toBe(true);
});

test('[COM-03] marcar todas las notificaciones propias como leídas', async ({ page }) => {
  await login(page);
  await page.goto('/notificaciones');
  const result = await api(page, '/api/v1/notificaciones/leer-todas/', 'POST', {});
  expect(result.status).toBe(200);
  const reread = await api(page, '/api/v1/notificaciones/');
  expect(reread.body.unreadCount).toBe(0);
  expect(reread.body.items.every(item => item.leida === true)).toBe(true);
});

test('[COM-04] estado de notificaciones persiste tras recargar', async ({ page }) => {
  await login(page);
  await page.goto('/notificaciones');
  await page.reload();
  const result = await api(page, '/api/v1/notificaciones/');
  expect(result.status).toBe(200);
  expect(result.body.unreadCount).toBe(0);
  expect(result.body.items.every(item => item.leida === true)).toBe(true);
});

test('[COM-05] registrar calificación propia elegible', async ({ page }) => {
  await login(page);
  await page.goto('/mis-calificaciones');
  const result = await api(page, '/api/v1/citas/1/calificacion/', 'POST', { puntuacion: 5, comentario: 'Prueba QA COM-05 Playwright' });
  expect(result.status).toBe(201);
  const ratings = await api(page, '/api/v1/calificaciones/me/');
  expect(ratings.status).toBe(200);
  const row = ratings.body.items.find(item => String(item.appointmentId) === '1');
  expect(row?.calificacion?.puntuacion).toBe(5);
});

test('[COM-06] doble calificación se rechaza sin sobrescribir', async ({ page }) => {
  await login(page);
  const before = await api(page, '/api/v1/calificaciones/me/');
  const result = await api(page, '/api/v1/citas/1/calificacion/', 'POST', { puntuacion: 3, comentario: 'Intento duplicado QA' });
  expectSafeError(result, [409], ['CONFLICT']);
  const after = await api(page, '/api/v1/calificaciones/me/');
  const row = after.body.items.find(item => String(item.appointmentId) === '1');
  expect(row?.calificacion?.puntuacion).toBe(5);
  expect(after.body.items).toHaveLength(before.body.items.length);
});

test('[COM-07] paciente A no puede calificar cita B3', async ({ page }) => {
  await login(page);
  const result = await api(page, '/api/v1/citas/3/calificacion/', 'POST', { puntuacion: 5, comentario: 'Intento ajeno QA COM-07' });
  expectSafeError(result, [404], ['NOT_FOUND']);
});

test('[COM-08] cita propia no finalizada no puede calificarse', async ({ page }) => {
  await login(page);
  const before = await api(page, '/api/v1/citas/6/');
  expect(before.status).toBe(200);
  expect(before.body.item.status).toBe('CONFIRMADA');
  const result = await api(page, '/api/v1/citas/6/calificacion/', 'POST', { puntuacion: 5, comentario: 'Intento no finalizada QA' });
  expectSafeError(result, [409], ['CONFLICT']);
  const after = await api(page, '/api/v1/citas/6/');
  expect(after.body.item.status).toBe('CONFIRMADA');
});

// 32–37 · Seguridad y aislamiento

test('[SEG-01] rutas de administrador denegadas al paciente', async ({ page }) => {
  await login(page);
  for (const route of ['/panel/administrador', '/usuarios', '/reportes']) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/acceso-denegado$/);
    await expect(page.locator('#navigation-state-title')).toHaveText('Acceso denegado');
    await expect(page.locator('body')).not.toContainText('QA_PRIV_');
  }
});

test('[SEG-02] rutas de recepción denegadas al paciente', async ({ page }) => {
  await login(page);
  for (const route of ['/panel/recepcionista', '/pacientes/nuevo']) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/acceso-denegado$/);
    await expect(page.locator('#navigation-state-title')).toHaveText('Acceso denegado');
  }
});

test('[SEG-03] rutas de fisioterapeuta denegadas al paciente', async ({ page }) => {
  await login(page);
  for (const route of ['/panel/fisioterapeuta', '/clinica']) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/acceso-denegado$/);
    await expect(page.locator('#navigation-state-title')).toHaveText('Acceso denegado');
  }
});

test('[SEG-04] logout impide volver a ver rutas y datos protegidos', async ({ page }) => {
  await login(page);
  const logoutPromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/v1/auth/logout/' && response.request().method() === 'POST'
  );
  await page.locator('.nav-logout button').click();
  expect((await logoutPromise).status()).toBe(200);
  for (const route of ['/panel/paciente', '/mi-progreso', '/pacientes/1', '/mis-indicaciones']) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/login$/);
  }
  for (const route of ['/api/v1/auth/me/', '/api/v1/pacientes/1/', '/api/v1/pacientes/me/seguimiento/', '/api/v1/recetas/me/']) {
    const result = await api(page, route);
    expectSafeError(result, [401], ['UNAUTHENTICATED']);
  }
});

test('[SEG-05] listados y errores no revelan registros de B', async ({ page }) => {
  await login(page);
  const agenda = await api(page, '/api/v1/citas/calendario/?start=2026-12-21&end=2026-12-22');
  expect(agenda.status).toBe(200);
  const ids = agenda.body.items.map(item => String(item.id)).sort();
  expect(ids).toEqual(['4', '6', '7', '9']);
  expect(agenda.body.items.every(item => item.extendedProps?.paciente === 'Paciente QA A')).toBe(true);
  const patients = await api(page, '/api/v1/pacientes/');
  expect(patients.status).toBe(200);
  expect(patients.body.items.map(item => String(item.id))).toEqual(['1']);
  const searchB = await api(page, '/api/v1/pacientes/?buscar=qa.paciente.otro');
  expect(searchB.status).toBe(200);
  expect(searchB.body.items).toHaveLength(0);
  const consultations = await api(page, '/api/v1/consultas/');
  expect(consultations.status).toBe(200);
  expect(consultations.body.items.map(item => String(item.id)).sort()).toEqual(['1', '2']);
  expect(consultations.body.items.every(item => item.patientId === '1' && item.clinicalNotesRestricted === true)).toBe(true);
  noPrivateMarkers(consultations.body);
  const foreign = await api(page, '/api/v1/citas/3/');
  expectSafeError(foreign, [404], ['NOT_FOUND']);
});

test('[SEG-06] PATCH sin CSRF se rechaza y cita A9 permanece programada', async ({ page }) => {
  await login(page);
  expect(createdAppointmentId).toBeTruthy();
  expect(createdAppointmentId).toBe('9');
  const before = await api(page, '/api/v1/citas/9/');
  expect(before.status).toBe(200);
  expect(before.body.item.status).toBe('PROGRAMADA');
  const attempt = await api(page, '/api/v1/citas/9/estado/', 'PATCH', {
    estado: 'CANCELADA', motivo_cancelacion: 'cambio_horario',
  }, { csrf: false });
  expect(attempt.status).toBe(403);
  const after = await api(page, '/api/v1/citas/9/');
  expect(after.status).toBe(200);
  expect(after.body.item.status).toBe('PROGRAMADA');
});
