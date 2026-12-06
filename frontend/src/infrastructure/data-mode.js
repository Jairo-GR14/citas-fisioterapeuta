// El modo API debe habilitarse de forma explícita (VITE_AUTH_MODE=api).
// Por defecto permanece la demostración mock para preservar pruebas y módulos.
export const DATA_MODE = import.meta.env?.VITE_AUTH_MODE === 'api' ? 'api' : 'mock';
