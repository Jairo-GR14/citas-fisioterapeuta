import { createUseCases } from '../application/use-cases/create-services.js';
import { createMockRepositories } from '../infrastructure/mock/repositories.js';
import { createDjangoSessionRepository } from '../infrastructure/api/session-repository.js';
import { createServiceRepository } from '../infrastructure/api/services-repository.js';
import { createSalazarRepository } from '../infrastructure/api/salazar-repository.js';
import { createConsultationRepository } from '../infrastructure/api/consultations-repository.js';
import { createRecipesRepository } from '../infrastructure/api/recipes-repository.js';
import { createFollowupRepository } from '../infrastructure/api/followup-repository.js';
import { DATA_MODE } from '../infrastructure/data-mode.js';
import { createCompletionApiRepository } from '../infrastructure/api/completion-repository.js';
import { createDashboardRepository } from '../infrastructure/api/dashboard-repository.js';

// Un solo modo por instancia. La identidad Django jamás se mezcla con registros mock.
export function createServices(options = {}) {
  const mockOptions = ['sleep', 'latency', 'fixtures'].some((key) => Object.hasOwn(options, key));
  const mode = options.mode ?? (mockOptions ? 'mock' : DATA_MODE);
  if (mode === 'mock') return createUseCases(createMockRepositories(options));
  if (mode !== 'api') throw new Error('Modo de datos desconocido.');
  const sessionRepository = createDjangoSessionRepository(options);
  return createUseCases({
    sessionRepository,
    salazarRepository: createSalazarRepository(sessionRepository),
    serviceApiRepository: createServiceRepository(sessionRepository),
    consultationApiRepository: createConsultationRepository(sessionRepository),
    recipesApiRepository: createRecipesRepository(sessionRepository),
    followupApiRepository: createFollowupRepository(sessionRepository),
    dashboardRepository: createDashboardRepository(sessionRepository),
    completionApiRepository: createCompletionApiRepository(sessionRepository),
  });
}

export const services = createServices();
