# QA — fase funcional mock

Fecha: 2026-12-04. Responsable: 08-QA. Encargo de Orquestación autorizado después de integrar las entregas 02/03/04/05/07.

## Dictamen

**Aprobado el alcance mock efectivamente comprobado**, con las limitaciones indicadas abajo. Sin defectos funcionales reproducidos pendientes de reasignación en estos recorridos. No constituye aprobación de seguridad real, WCAG completa, Django, API ni despliegue.

- Node: **34 tests, 34 aprobados, 0 fallos, 0 omitidos**.
- Edge real mediante CDP: **33 grupos de comprobaciones, 33 aprobados, 0 fallos en la ejecución final**. No son 33 tests de `node:test`; cada grupo contiene varias aserciones y acciones DOM.
- Build integrado: **correcto**, 48 módulos; dos advertencias no bloqueantes `MODULE_LEVEL_DIRECTIVE` de React Router (`"use client"`).
- Visual: **9 capturas de viewport revisadas**; no equivalen a nueve pruebas automatizadas adicionales.
- SSR: **no ejecutado por QA en esta etapa**; no se contabilizan las verificaciones SSR históricas de UI.
- No se ejecutaron las **483 pruebas Django históricas**; no se afirma su reaprobación.

## Entradas y cambios propios

Leídos completos `AGENTS.md`, `agents/frontend/08-qa.md`, `docs/brief.md`, plan y contrato de fase funcional y reportes funcionales 02/03/04/05/07. Contrastados LoginPage, DashboardPage, AppRoutes y package con el contrato vigente. La aprobación de mocks de esta etapa prevalece sobre las restricciones históricas de la fase técnica, solo para el alcance asignado.

Archivos escritos por QA exclusivamente:

- `frontend/tests/qa-browser.mjs`: arnés reproducible sin dependencias nuevas.
- `docs/qa/fase-funcional.md`: este informe (territorio excepcional asignado; no se escribe reporte en archivos de otros propietarios).

Sin modificaciones de funcionales, package, dependencias, Django, BD, migraciones, templates o `.env`. Solo fixtures públicos ficticios; no se leen datos privados. Sin correcciones de producto por QA. El build genera el `dist` habitual; las evidencias y el perfil de Edge quedan fuera del proyecto, en TEMP autorizado. No se instaló ni utilizó Playwright.

## Reproducción

Entorno observado: Windows, Node **v26.13.1**, npm **11.20.0**, Edge **158.0.4370.45**, Vite **8.4.1**.

Desde la raíz, PowerShell:

```powershell
cd frontend
node --test tests/architecture-functional.test.js src/features/auth/session-controller.test.js src/features/dashboard/presentation.test.js src/features/navigation/routes.test.js
npm run build
node tests/qa-browser.mjs
```

Desglose Node: Arquitectura **21**, controlador Auth **4**, presentación Dashboard **4**, decisiones Navegación **5**. Salida de ejecución conjunta: `tests 34`, `pass 34`, `fail 0`, `skipped 0`.

El arnés inicia Vite programáticamente en localhost con puerto libre; inicia su propio Edge headless con `--remote-debugging-port=0` y un directorio de perfil nuevo. Descubre CDP leyendo **el DevToolsActivePort de ese perfil**, no adjuntándose a perfiles del usuario. Usa WebSocket/fetch nativos de Node; esperas DOM acotadas a 100 intentos de 100 ms y timeout de comandos CDP de 10 s. Cierra navegador/servidor propios en `finally`. No espera ni consulta subagentes.

Ultima salida: `TOTAL 33 PASS 33 FAIL 0`, exit 0.

Evidencia de la ejecución final:

```text
C:\Users\cosca\AppData\Local\Temp\opencode\fisio-qa-1796435455423\
  results.json
  desktop-administrador.png
  desktop-recepcionista.png
  desktop-fisioterapeuta.png
  desktop-paciente.png
  mobile-administrador-320.png
  mobile-recepcionista-320.png
  mobile-fisioterapeuta-320.png
  mobile-paciente-320.png
  mobile-login-320.png
  profile\
```

`results.json` conserva nombres y resultado de los 33 grupos, solicitudes observadas y excepciones runtime. Es evidencia local temporal, no un artefacto desplegado ni versionado. Las capturas son del viewport actual; el foco puede desplazar el documento verticalmente. No son capturas de toda la página.

## Matriz requisito → prueba → resultado

| Requisito del contrato | Prueba efectivamente ejecutada | Resultado |
|---|---|---|
| Login obligatorio y accesible | CDP submit vacío: errores de ambos campos, `aria-invalid`, foco en Usuario; labels asociados a inputs | PASS |
| Mensaje genérico de credenciales inválidas | CDP escritura con setters nativos/evento input, submit, mensaje genérico y foco en resumen alert | PASS |
| Username trim, máximo 150; password literal, sin min8 | Node límites/tipos/inmutabilidad; CDP maxlength=150, ausencia minlength, espacios en password fallan; mismo usuario con espacios y password exacta entra mediante Enter real | PASS |
| Mostrar/ocultar y teclado básico | CDP toggle password/text, vuelta a password; Tab desde Usuario llega a Contraseña; Enter activa submit | PASS |
| Cuatro demos y panel independiente | CDP selección de cada tarjeta no autentica, rellena username; submit abre ruta exacta, muestra métricas/fecha demo | PASS, cuatro roles |
| Indicadores reales del caso de uso, moneda centavos | Node derivaciones con fixtures modificados y límites fecha; CDP compara todas las etiquetas/valores DOM con servicio aislado y constantes esperadas | PASS |
| Propiedad fisioterapeuta/paciente | Node identidad proviene de sesión, no parámetro externo; CDP agenda completa (orden, fechas/horas, nombres aplicables, servicio) coincide con caso de uso filtrado; paciente solo `patient-1`, fisio solo `physio-1`; próxima cita coincide | PASS |
| Anónimo y panel ajeno | CDP arranque en URL protegida redirige a login; los cuatro roles intentan un panel ajeno por navegación SPA, llegan a `/acceso-denegado`, sin métricas ajenas; salida útil vuelve al panel propio | PASS |
| Matriz completa rol/ruta | Node `routes.test.js`: las 16 combinaciones de rol/panel y estados loading/anónimo | PASS (no se ejecutaron las 16 combinaciones en CDP) |
| Logout, historial y recarga | CDP logout de los cuatro roles y Atrás no restauran métricas; recarga autenticada vuelve a login; logout durante carga y recarga posterior no resucitan sesión | PASS |
| 404 con salida | CDP URL desconocida muestra Página no encontrada y enlace al login; enlace funciona | PASS |
| Loading/empty/error/retry/default | CDP paciente: empty→dos ceros/sin filas, acción vuelve a datos; error→Reintentar→loading→mismo error intencional; default recupera agenda | PASS |
| Descarte de respuestas viejas | CDP cambios rápidos default/empty/error/default, espera superior a latencia y confirma último escenario sin error previo; logout durante carga; Node carreras logout/cambio de cuenta/login concurrente/cleanup | PASS |
| Escenarios para todos los roles | Node empty/error deterministas para los cuatro roles; CDP interacción exhaustiva de escenarios solo paciente | PASS con alcance explícito |
| Menú móvil accesible | CDP a 320 px: abre, `aria-expanded`, foco en primer enlace, Escape cierra y devuelve foco al toggle; botón Cerrar menú; navegación a catálogo cierra menú y deja foco en inicio de ruta/contenido; retorno al panel | PASS |
| Responsive | CDP 320×900: login y cuatro paneles sin overflow horizontal del documento; tabla desborda dentro de región propia; escritorio 1440×1000; nueve capturas revisadas | PASS en tamaños probados |
| Reduced motion básico | CDP emula `prefers-reduced-motion: reduce`, consulta media y duraciones computadas de animación ≤0.01 s | PASS básico, no auditoría completa |
| Sin persistencia de sesión/credenciales | Node snapshots sin password/token; CDP localStorage/sessionStorage vacíos y cookies vacías tanto autenticado por rol como al final; recarga pierde sesión | PASS |
| Sin conexión Django/API | CDP Network durante todo el recorrido: sin llamadas HTTP de datos/API/Django; solicitudes locales de módulos/Vite y fuentes Google permitidas; sin excepciones runtime no capturadas | PASS en recorrido observado |
| Mocks y capacidades pendientes honestas | Capturas muestran MOCK/Información ficticia, fecha fija, proyección no cobros, módulos Pendiente; no se afirma CRUD operativo | PASS observado |

Valores de métricas comprobados:

| Panel | Valores en orden del contrato |
|---|---|
| Administrador | 5 pacientes; 5 fisioterapeutas; 4 citas hoy; 200000 centavos → **$2,000.00 MXN** |
| Recepción | 4 hoy; 5 pacientes; 5 pendientes |
| Fisioterapeuta | 2 hoy propias; 2 pacientes atendidos; 2 pendientes propias |
| Paciente | 2 pendientes propias; 2 completadas propias |

## Revisión visual y accesibilidad: alcance exacto

Se abrieron las nueve PNG de la ejecución final. En los viewports capturados: identidad teal/stone coherente, títulos de cuatro paneles diferentes, tarjetas legibles, campos/ayudas visibles, texto envuelto sin recortes horizontales y foco visible en el menú tras Escape. Los datos se identifican como demo; las capacidades futuras no aparentan ser operaciones disponibles.

El ancho documental y la contención de tablas se midieron con DOM en los cuatro paneles. Las capturas móviles no muestran toda la agenda inferior: no se infiere inspección visual de cada celda fuera del viewport. Sí se contrastaron sus datos por DOM.

El recorrido combina clicks DOM para la mayoría de acciones y eventos de teclado CDP reales para Tab, Enter y Escape. No equivale a recorrer toda la aplicación exclusivamente con teclado ni con lector de pantalla. No se certifican anuncios percibidos por NVDA/JAWS/VoiceOver, contraste WCAG medido, zoom 200/400%, todos los breakpoints, gestos táctiles físicos, navegadores distintos de Edge ni acceso sin fuentes externas. Reduced motion es comprobación computada básica, no evaluación vestibular completa.

## Defectos, propietarios y límites de aceptación

**Defectos de producto confirmados abiertos: ninguno en estas pruebas.** No hay cambios funcionales ni defectos críticos sin comunicar.

Durante el desarrollo del arnés hubo falsos negativos corregidos **solo en el test**: expectativa monetaria que omitía el sufijo contractual `MXN`; evento Enter CDP sin `text: '\r'`; expectativa excesivamente restrictiva del foco de ruta. La aplicación usa foco global `navigation-route-start` además del foco de layout `navigation-content`; ambos son destinos válidos para este chequeo. Las ejecuciones intermedias no se suman a los resultados finales y no se presentan como defectos del producto.

| Pendiente/límite | Severidad | Responsable de seguimiento |
|---|---|---|
| Lector de pantalla, contraste medido, zoom y recorrido completo keyboard-only no ejecutados | Sin clasificar como defecto: prueba pendiente | 08-QA con 03-UI/04-Auth/07-Navegación según hallazgo |
| Responsive fuera de 320/1440 y otros motores no comprobado | Riesgo de cobertura, no fallo reproducido | 08-QA / 03-UI / propietarios de features |
| Navegador probado sobre servidor dev Vite, no preview del bundle ni hosting final | Límite de evidencia; build sí ejecutado | 01-Orquestación / 07-Navegación |
| Guardas cliente no son autorización de servidor; responsable/contratos API todavía pendientes | Restricción de alcance aprobada, no vulnerabilidad nueva de esta demo | 01-Orquestación / futuro responsable backend; 09 solo integración confirmada |

No hay script de lint en package: **lint no ejecutado**; no se instalan herramientas para simularlo. `git diff --check` de territorio QA devolvió exit 0; el repositorio presenta frontend/documentación como archivos no rastreados, por lo que un diff vacío no demuestra integridad de todos los archivos. QA garantiza sus escrituras limitadas a los dos archivos listados, no atribuye a su ejecución el estado previo ni realiza commits.
