import test from 'node:test';
import assert from 'node:assert/strict';
import { createSalazarRepository } from '../src/infrastructure/api/salazar-repository.js';

const origin = process.env.SALAZAR_QA_ORIGIN;
const fixture = process.env.SALAZAR_QA_FIXTURE
  ? JSON.parse(process.env.SALAZAR_QA_FIXTURE)
  : null;

function createClient() {
  const cookies = new Map();
  let csrfToken = '';

  async function request(path, options = {}) {
    const method = options.method || 'GET';
    const headers = { Accept: 'application/json' };

    if (cookies.size) {
      headers.Cookie = [...cookies]
        .map(([key, value]) => `${key}=${value}`)
        .join('; ');
    }

    if (method !== 'GET') {
      headers['Content-Type'] = 'application/json';
      if (csrfToken || cookies.get('csrftoken')) {
        headers['X-CSRFToken'] = cookies.get('csrftoken') || csrfToken;
      }
    }

    const response = await fetch(`${origin}/api/v1${path}`, {
      method,
      headers,
      ...(options.body !== undefined
        ? { body: JSON.stringify(options.body) }
        : {}),
      redirect: 'manual',
    });

    const setCookies = response.headers.getSetCookie?.()
      ?? [response.headers.get('set-cookie')].filter(Boolean);

    for (const header of setCookies) {
      for (const match of header.matchAll(
        /(?:^|,\s*)(csrftoken|sessionid)=([^;,\s]+)/g
      )) {
        cookies.set(match[1], match[2]);
      }
    }

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const error = new Error(
        `HTTP ${response.status}: ${method} ${path}`
      );
      error.status = response.status;
      throw error;
    }

    return data;
  }

  return {
    request,
    async login(username) {
      const data = await request('/auth/csrf/');
      csrfToken = data?.csrfToken
        || data?.csrf_token
        || cookies.get('csrftoken')
        || '';

      await request('/auth/login/', {
        method: 'POST',
        body: { username, password: fixture.password },
      });
    },
  };
}

if (origin && fixture) {
  test('Integración real de Salazar con Django', async (t) => {
    const admin = createClient();
    await admin.login('qa-admin');

    const repository = createSalazarRepository(admin);

    await t.test('Consulta pacientes reales', async () => {
      const result = await repository.listPatients();
      assert.ok(result.items.some(
        (p) => p.id === fixture.patientId
      ));
    });

    await t.test('Consulta fisioterapeutas y horarios', async () => {
      const professionals = await repository.listPhysiotherapists();
      assert.ok(professionals.items.some(
        (p) => p.id === fixture.physiotherapistId
      ));

      const schedules = await repository.getPhysiotherapistSchedule({
        id: fixture.physiotherapistId,
      });
      assert.ok(schedules.items.length > 0);
    });

    await t.test('Opciones reales para agendar', async () => {
      const options = await repository.getBookingOptions();
      assert.ok(options.services.length > 0);
      assert.ok(options.motivos.some(
        (m) => m.id === fixture.motivo
      ));
    });

    await t.test('Consulta cita existente', async () => {
      const result = await repository.getAppointment({
        id: fixture.bookingId,
      });
      assert.equal(result.item.id, fixture.bookingId);
    });

    await t.test('Impide horarios superpuestos', async () => {
      await assert.rejects(
        repository.createSchedule({
          id: fixture.physiotherapistId,
          data: {
            dia_semana: fixture.weekday,
            hora_inicio: '10:00',
            hora_fin: '12:00',
            activo: true,
          },
        }),
        (error) => error.status === 409
      );
    });

    await t.test('Paciente no consulta registros ajenos', async () => {
      const patient = createClient();
      await patient.login('qa-paciente');

      await assert.rejects(
        patient.request(`/pacientes/${fixture.otherId}/`),
        (error) => [403, 404].includes(error.status)
      );
    });

    await t.test('Usuario anónimo no consulta pacientes', async () => {
      const anonymous = createClient();
      await assert.rejects(
        anonymous.request('/pacientes/'),
        (error) => error.status >= 400
      );
    });
  });
}
