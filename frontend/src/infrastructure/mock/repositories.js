import { AppError } from '../../domain/errors.js';
import { DEMO_ACCOUNTS, MOCK_FIXTURES } from './fixtures.js';
import { createMockStore } from './store.js';
import { createMasterRepositories } from './master-repositories.js';
import { createAppointmentRepositories } from './appointment-repositories.js';
import { createClinicalRepositories } from './clinical-repositories.js';
import { createCompletionRepositories } from './completion-repositories.js';

const clone = (value) => structuredClone(value);
const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createMockRepositories({ latency = 400, sleep = defaultSleep, fixtures = MOCK_FIXTURES } = {}) {
  if (!Number.isFinite(latency) || latency < 300 || latency > 600) {
    throw new RangeError('La latencia mock debe estar entre 300 y 600 ms.');
  }
  const data = createMockStore(fixtures);
  let session = null;
  let mutation = 0;
  const wait = () => sleep(latency);
  const usable = (id) => {
    const account = data.accounts.find((a) => a.id === id);
    if (!account?.activo || !account?.profileActivo) return false;
    const entity = account.patientId ? data.patients.find((r) => r.id === account.patientId)
      : account.physiotherapistId ? data.physiotherapists.find((r) => r.id === account.physiotherapistId) : null;
    return !account.patientId && !account.physiotherapistId || Boolean(entity?.activo);
  };
  return {
    ...createMasterRepositories({ store: data, wait }),
    ...createAppointmentRepositories({ store: data, wait }),
    ...createClinicalRepositories({ store: data, wait }),
    ...createCompletionRepositories({ store: data, wait }),
    masterContextRepository: {
      assertSession(id) {
        if (!session || session.user.id !== id || !usable(id)) throw new AppError('UNAUTHENTICATED', 'La cuenta o sesión ya no está disponible.');
      },
      getAccount(id) { return clone(data.accounts.find((a) => a.id === id)); },
      getRelations() { return data.appointments.map(({ patientId, physiotherapistId }) => ({ patientId, physiotherapistId })); },
    },
    sessionRepository: {
      async login({ username, password }) {
        const version = ++mutation;
        await wait();
        if (version !== mutation) throw new AppError('UNAUTHENTICATED', 'La sesión cambió.');
        const account = DEMO_ACCOUNTS.find((a) => a.username === username && a.password === password);
        if (!account || !usable(account.id)) throw new AppError('INVALID_CREDENTIALS', 'Usuario o contraseña incorrectos, o cuenta no disponible.');
        // Explicit allowlist: never spread an account with credentials into Session.
        session = { mode: 'mock', user: {
          id: account.id, username: account.username, displayName: account.displayName,
          role: account.role, patientId: account.patientId, physiotherapistId: account.physiotherapistId,
        } };
        return clone(session);
      },
      async logout() {
        ++mutation;
        session = null;
        await wait();
        return null;
      },
      async getSession() {
        if (session && !usable(session.user.id)) session = null;
        return clone(session);
      },
    },
    dashboardRepository: {
      async getSnapshot(scenario = 'default') {
        await wait();
        if (scenario === 'error') throw new AppError('MOCK_ERROR', 'Error de demostración al cargar el panel. Puedes reintentar.');
        if (scenario === 'empty') return { patients: [], physiotherapists: [], appointments: [] };
        return clone({ patients: data.patients, physiotherapists: data.physiotherapists,
          appointments: data.appointments.map((a) => ({
            ...a,
            patientName: data.patients.find((r) => r.id === a.patientId)?.name
              ?? [data.patients.find((r) => r.id === a.patientId)?.nombre, data.patients.find((r) => r.id === a.patientId)?.apellidos].filter(Boolean).join(' '),
            physiotherapistName: data.physiotherapists.find((r) => r.id === a.physiotherapistId)?.name
              ?? [data.physiotherapists.find((r) => r.id === a.physiotherapistId)?.nombre, data.physiotherapists.find((r) => r.id === a.physiotherapistId)?.apellidos].filter(Boolean).join(' '),
          })),
        });
      },
    },
  };
}
