# Contrato frontend — fase técnica mock

Estado: autorizado por actualización del usuario el 2026-12-04 para estructura y componentes compartidos exclusivamente. No habilita formularios, páginas de negocio, sesiones falsas, datos de pacientes ni integración API.

## Stack y ejecución

Proyecto independiente en `frontend/`, JavaScript/JSX. React, Vite, Tailwind CSS con `@tailwindcss/vite`, React Router, Animate.css, Montserrat y Google Material Icons. Sin dependencias adicionales. Comandos desde `frontend/`: `npm install`, `npm run dev`, `npm run build`, `npm run preview`. No ejecutar comandos Django ni tocar BD/templates.

## Territorios exclusivos

- Arquitectura: `frontend/package.json`, lockfile, `index.html`, `vite.config.js`, `.gitignore`, `README.md`, `src/main.jsx`, `src/app/App.jsx`, `src/domain/**`, `src/application/**`, `src/infrastructure/**`.
- UI: **`frontend/src/shared/ui/**` y `frontend/src/styles.css` exclusivamente**.
- Resto de territorios no asignados: no crear archivos sin coordinación. Infraestructura HTTP no transferida al Integrador; no implementar conexión todavía.

## Exports acordados

- UI entrega `frontend/src/shared/ui/SharedComponentsPreview.jsx`, con export **nombrado** `SharedComponentsPreview`. Componente sin props obligatorias. Vista catálogo técnico accesible y responsive; no página de negocio.
- `src/app/App.jsx` importa `{ SharedComponentsPreview }` desde `../shared/ui/SharedComponentsPreview.jsx` y lo renderiza. No añade sesión, permisos ficticios ni navegación funcional a módulos.
- `src/main.jsx` importa `./styles.css`, `animate.css/animate.min.css`; monta App en StrictMode y BrowserRouter. UI no vuelve a montar router.
- `src/styles.css` pertenece a UI e incluirá `@import "tailwindcss";` y estilos globales Montserrat. Arquitectura no creará un stub para este archivo ni para el componente UI.
- `src/domain/roles.js` exporta `ROLES` (objeto congelado con las claves/valores exactos `ADMINISTRADOR`, `RECEPCIONISTA`, `FISIOTERAPEUTA`, `PACIENTE`) y `ROLE_CATALOG` (lista congelada de `{ value, label }`). UI puede importarla desde `../../domain/roles.js` en SharedComponentsPreview.
- `src/application/prototype-status.js` exporta `PROTOTYPE_STATUS`: estado técnico, sin usuario ni sesión.
- `src/infrastructure/data-mode.js` exporta `DATA_MODE = 'mock'`, indicador de planificación sin repositorios de negocio. No fallback API, no red de datos, no almacenamiento.

## Requisitos de la vista técnica UI

Texto inequívoco **«Prototipo sin conexión»**. Mostrar cuatro roles como catálogo informativo, nunca selector de autenticación. Componentes compartidos de presentación, estados de interfaz y controles de demostración sin envío ni persistencia. Sin formularios de negocio, dashboard/indicadores inventados, pacientes, credenciales ni enlaces de funcionalidades inexistentes. Controles interactivos deben tener efecto técnico explícito o estar deshabilitados con explicación. Respetar reducción de movimiento, foco, nombres accesibles y contraste.

Montserrat y Google Material Icons se enlazan desde `index.html` mediante Google Fonts; su disponibilidad externa no implica conexión API ni garantiza funcionamiento offline de tipografía/iconos. No usar lucide ni librerías de componentes.

## Aceptación y dependencias

Arquitectura publica base y avisa al Orquestador; UI crea sus dos territorios sin editar App/main/configuración. El build completo solo se verifica después de la entrega UI. La compilación no certifica negocio, autorización ni tests históricos Django.

Skill `ui-ux-pro-max` no disponible en esta sesión: no se ha utilizado ni se declara utilizado.

API real pendiente de responsable backend, diseño de contratos y autorización posterior; los endpoints JSON parciales existentes permanecen intactos y no se consumen.
