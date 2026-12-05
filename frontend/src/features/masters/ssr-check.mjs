// Reproducible compilation/SSR smoke, not a browser interaction test.
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const pages = await server.ssrLoadModule('/src/features/masters/index.js');
  const { AuthProvider } = await server.ssrLoadModule('/src/features/auth/AuthProvider.jsx');
  const routes = [
    ['PatientListPage', '/pacientes'],
    ['PatientDetailPage', '/pacientes/patient-1'],
    ['PatientFormPage', '/pacientes/nuevo'],
    ['PatientDeactivatePage', '/pacientes/patient-1/desactivar'],
    ['PhysiotherapistListPage', '/fisioterapeutas'],
    ['PhysiotherapistDetailPage', '/fisioterapeutas/physio-1'],
    ['PhysiotherapistFormPage', '/fisioterapeutas/nuevo'],
    ['PhysiotherapistSchedulePage', '/fisioterapeutas/physio-1/horarios'],
    ['ServiceListPage', '/servicios'],
    ['ServiceDetailPage', '/servicios/service-1'],
    ['ServiceFormPage', '/servicios/nuevo'],
  ];
  for (const [name, path] of routes) {
    assert.equal(typeof pages[name], 'function', name);
    const html = renderToString(createElement(MemoryRouter, { initialEntries: [path] },
      createElement(AuthProvider, null, createElement(Routes, null,
        createElement(Route, { path: '*', element: createElement(pages[name]) })))));
    assert.match(html, /masters-page/u, name);
    assert.doesNotMatch(html, /type="password"/u, 'SSR sin sesión no muestra altas');
  }
  console.log(`SSR: ${routes.length} exports compilados/renderizados en estado inicial sin sesión.`);
} finally {
  await server.close();
}
