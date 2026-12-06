import { createUseCases } from '../application/use-cases/create-services.js';
import { createMockRepositories } from '../infrastructure/mock/repositories.js';
import { createDjangoSessionRepository } from '../infrastructure/api/session-repository.js';
import { DATA_MODE } from '../infrastructure/data-mode.js';
import { AppError } from '../domain/errors.js';

// Un solo modo por instancia. La identidad Django jamás se mezcla con registros mock.
export function createServices(options = {}) {
  if (DATA_MODE === 'mock') return createUseCases(createMockRepositories(options));
  if (DATA_MODE !== 'api') throw new Error('Modo de datos desconocido.');
  return createUseCases({
    sessionRepository: createDjangoSessionRepository(options),
    dashboardRepository: {
      async getSnapshot() {
        throw new AppError('API_PENDING', 'Los datos del panel están pendientes de conectar con Django.');
      },
    },
  });
}

export const services = createServices();
