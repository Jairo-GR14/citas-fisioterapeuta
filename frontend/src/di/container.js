import { createUseCases } from '../application/use-cases/create-services.js';
import { createMockRepositories } from '../infrastructure/mock/repositories.js';
import { DATA_MODE } from '../infrastructure/data-mode.js';

// Single composition root. No API adapter or silent network fallback exists.
export function createServices(options = {}) {
  if (DATA_MODE !== 'mock') throw new Error('Modo de datos no implementado.');
  return createUseCases(createMockRepositories(options));
}

export const services = createServices();
