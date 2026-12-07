// Producción/desarrollo usan Django; la demostración requiere selección expresa.
export const DATA_MODE = import.meta.env?.VITE_AUTH_MODE || 'api';
