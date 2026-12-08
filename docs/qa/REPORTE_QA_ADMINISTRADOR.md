# Informe QA E2E — administrador Fisio-Citas · FASE2

## Resultado vigente

Infraestructura perfeccionada y validada, sin corregir código funcional.
Corrida nueva: `2026-12-08T04-26-40-243Z-fd9d4875`; referencia `main/ea09958`.
**80 planificados y ejecutados;71 aprobados;9 fallidos;0 omitidos;0 bloqueados;
0 interrumpidos;0 no ejecutados.80 intentos;0 reintentos;0 flaky.**
Los ceros proceden del inventario obligatorio verificado y de los eventos reales, no de constantes.
**Dictamen automático: NO APROBADO**, por los siete defectos funcionales conservados.
Auditoría de evidencias: **PASS**,21 árboles inspeccionados,0 hallazgos.

- [HTML de la corrida](evidencias/admin-v2/2026-12-08T04-26-40-243Z-fd9d4875/index.html)
- [Contadores, intentos y dictamen JSON](evidencias/admin-v2/2026-12-08T04-26-40-243Z-fd9d4875/resumen.json)
- [Auditoría completa](evidencias/admin-v2/2026-12-08T04-26-40-243Z-fd9d4875/audit.json)
- [Matriz vigente](MATRIZ_QA_ADMINISTRADOR.md), [comandos](README_ADMINISTRADOR.md).

El ID anterior identifica esta entrega histórica. Para futuras corridas los comandos
leen automáticamente `ULTIMA_CORRIDA_ADMIN.json` y `evidencias/admin-v2/latest.json`;
**no hay que editar identificadores, fechas ni rutas históricas**.

## Las siete correcciones de infraestructura

| ID | Cambio implementado | Verificación |
|---|---|---|
|QA-001|Registro único por corrida y módulo; inventario previo por Playwright; consolidador consume solo ese registro y rechaza módulos ajenos. Sin IDs históricos en código.|Corrida completa de10 módulos; test de registro ajeno/traversal PASS. Históricos conservados, no agregados.|
|QA-002|Dictamen derivado de todos los obligatorios, resultados y auditoría; falla cerrado ante cobertura vacía/desconocida, pendientes, errores o flaky.|Regresiones prueban APROBADO con todo PASS y rechazo ante cada condición incompleta. Corrida real NO APROBADO.|
|QA-003|Estados mutuamente excluyentes, inventario contrastado, intentos por ID/retry; comienzo sin final cuenta como intento interrumpido. Cobertura desconocida se informa null.|80 casos/80 intentos comprobados. Pruebas de skipped con begin, bloqueo declarado, timeout, retry e interrupción PASS.|
|QA-004|Historial completo de secretos desde request/response y cookies antiguas; trazas solo acciones; capturas enmascaradas y atestadas; saneamiento/auditoría recursiva de JSON, HTML embebido, ZIP, base64, buffers, texto y nombres de archivo. Configuración QA por allowlist.|Auditoría final PASS,0 hallazgos; regresiones de secretos antiguos, headers desconocidos, adjuntos, imágenes no atestadas, nombres secretos y exclusiones PASS. Settings ignoran un entorno simulado de producción.|
|QA-005|Scripts npm de suite, módulo, consolidación, auditoría e infraestructura; npm test descubre todas las pruebas existentes; wrapper PowerShell documentado.|190 React PASS;6 comprobaciones Node de infraestructura PASS, con10 pruebas Python internas PASS; npm ci aislado PASS.|
|QA-006|Fechas relativas a la clínica: finalizadas pasadas, en proceso hoy y reservas futuras. Recursos separados para operaciones válidas; oráculo monetario conocido actualizado.|Suite completa mantiene80 casos y las siete incidencias. Reportes validan7 citas, estados1/1/2/2/1,445.00MXN y promedio4.0.|
|QA-007|Solicitudes con campos reales de API, formularios reales válidos, revisiones exactas y recursos elegibles. Oráculo ORM solo lectura compara hashes/cantidades de14 tablas antes/después.|19 casos de seguridad PASS; POST/PATCH prohibidos403 FORBIDDEN sin mutaciones, CSRF y privacidad conservados. Reservas negativas también verifican invariancia.|

### Validación ejecutada

- Sintaxis de JS/MJS, AST de Python y parser PowerShell: PASS.
- `npm test`:190/190 PASS,0 omitidas,0 fallidas. Se mantienen intactos los tests React.
- `npm run qa:admin:infra`:6/6 Node PASS; el sexto ejecuta10 regresiones Python PASS.
- `npm run qa:admin`: suite completa80 casos en Edge real conectado a React/Django, sin mocks.
- Consolidación automática al terminar, y `npm run qa:admin:assemble` para recuperación
  de exportación, sin repetir pruebas E2E ni modificar su resultado.
- `npm run qa:admin:audit`: código0,21 árboles,0 hallazgos; verifica tanto fuentes
  saneadas como publicación y archivos agregados.
- Se comprobó que BUG-001 a BUG-007 continúan documentados y reproducidos.
- `git check-ignore` confirmó exclusión de caché Python, SQLite, secretos privados,
  punteros locales e históricos de fase1 no certificados por v2.

### Dos incidencias de entorno/infraestructura resueltas sin ocultarlas

1. **npm ci en la carpeta activa: EPERM.** Los archivos nativos estaban bloqueados
   por procesos existentes. No se detuvieron servidores ajenos. Se restauraron las
   dependencias con `npm install --ignore-scripts`; se verificó `npm ci` con los mismos
   package/lock en una carpeta nueva dentro de TEMP/opencode: PASS,0 vulnerabilidades.
   No se añadió ninguna dependencia nueva en fase2.
2. **Exportación de cinco módulos: MAX_PATH de Windows.** La ejecución E2E sí concluyó
   con80 resultados, pero los adjuntos largos se pusieron en cuarentena al escribir
   el árbol de exportación. Se corrigió el manejo de rutas extendidas de Windows,
   se añadió regresión específica y se reexportaron los resultados existentes.
   **No se repitió ningún caso E2E para obtener el71/9.** El registro conserva cinco
   eventos de recuperación y sus errores previos en `infrastructureHistory`; los
   consolidados fallidos previos permanecen en `consolidation-history/`.

### Resultado por módulo

| Módulo | PASS | FAIL |
|---|---:|---:|
|Autenticación/dashboard/logout|5|0|
|Usuarios|1|0|
|Maestros|14|1|
|Horarios|3|3|
|Citas|7|1|
|Notificaciones|1|1|
|Reportes|1|0|
|Seguridad|19|0|
|Interfaz|19|3|
|Geometría de controles|1|0|
|**Total**|**71**|**9**|

Los nueve fallos siguen siendo: textos BUG-001/003/005, búsquedas completas
BUG-002/004, notificaciones del superusuario sin perfil BUG-006 y tres listados
móviles del BUG-007. El administrador ordinario y el superusuario no se confunden.

### Archivos de fase2

- Modificados: `frontend/e2e/admin/{run.mjs,assemble.mjs,fixtures.js,prepare.py,
  qa_settings.py,vite.qa.mjs,sanitize_trace.py,audit_artifacts.py,
  appointments.spec.js,notifications.spec.js,reports.spec.js,security.spec.js,.gitignore}`.
- Creados: `frontend/e2e/admin/{paths.mjs,counts.mjs,registry-reporter.mjs,
  evidence_policy.py,snapshot.py,audit.mjs,infra-checks.qa.mjs,test_evidence_policy.py}`.
- Modificados: `frontend/playwright.admin.config.js`, scripts de `frontend/package.json`.
  El lockfile conserva las dependencias previamente aprobadas; compatibilidad npm ci verificada.
- Documentación/config QA: `docs/qa/{.gitignore,README_ADMINISTRADOR.md,
  EJECUTAR_QA_ADMINISTRADOR.ps1,ADMIN_QA_PROGRESO.md,REPORTE_QA_ADMINISTRADOR.md,
  MATRIZ_QA_ADMINISTRADOR.md}`, reporte de entrega en `docs/reportes/08-qa-administrador-e2e.md`
  y evidencia saneada nueva en `docs/qa/evidencias/admin-v2/`.
- Puntero de corrida y datos raw/BD/secretos: locales, excluidos de publicación.

No se modificaron Django/React funcional, agentes ni la base habitual; no se realizaron
git add/commit/push. Los servidores ajenos de8000/5173 se conservaron.
La corrección de los siete bugs de producto sigue pendiente de autorización de Jairo.

### Límites de seguridad y aprobación

El saneamiento no se limita a cookies finales: captura también los valores previos
y renovados. Las capturas solo se exportan con máscara y hash atestado; se comprueban
secretos conocidos visibles, **sin afirmar OCR universal**. La auditoría inspecciona
contenidos y hashes, no es una firma de terceros. Raw, sesiones, SQLite, secretos,
HAR/video no atestados y temporales no se publican. Los reportes antiguos de fase1
se conservan, pero quedan excluidos de cualquier futura publicación.

El entorno sigue siendo SQLite local y Edge headless. No certifica producción,
concurrencia PostgreSQL, otros navegadores ni flujos funcionales completos de otros roles.
La suite es reutilizable sin ajustes manuales de ejecución; **la aprobación funcional
del administrador continúa denegada** por sus defectos reales.

---

# Anexo histórico — informe de FASE1 (conservado)

## Dictamen: NO APROBADO

**80 casos únicos ejecutados:71 aprobados y9 fallidos**, correspondientes a7 incidencias
(BUG-007 afecta tres casos móviles). Bloqueados:0; no ejecutados en la suite planificada:0.
Esto no implica cobertura exhaustiva de cada combinación de datos, cuenta o navegador.

Referencia: `main`, `ea0995878600615e84c90832f1206a1eb1daca5d`.
Ejecución local7 de diciembre2026, Windows/PowerShell, Python3.14.3, Django6.1.2,
Node26.13.1, Microsoft Edge158.0.4370.61 y Playwright1.65.2.
Backend8017 y React/Vite5187, modo API, cookies y CSRF reales.
Base: SQLite nueva por bloque, bajo TEMP/opencode; marcador, ruta y PRAGMA verificados antes
de escrituras. No se utilizó ni copió `db.sqlite3` habitual. Datos exclusivamente ficticios.
No se modificó Django, React funcional, agentes, respaldos ni cambios locales ajenos.
Las cifras previas667+3 Django y190 React fueron aportadas por Jairo; no se reejecutaron ni certifican aquí.

## Ejecuciones y trazabilidad

| Bloque | Intentos | PASS | FAIL | Observación |
|---|---:|---:|---:|---|
|1|6|5|1|Autenticación y reportes; error de selector Reportes básicos corregido|
|2|23|15|8|Maestros, horarios y usuarios; incluye selectores exactos corregidos|
|3|32|27|5|Citas, notificaciones, horarios y seguridad; dos supuestos de método/status corregidos|
|4|25|22|3|Interfaz y verificaciones corregidas; overflow móvil|
|5|5|2|3|Diagnóstico de los tres fallos móviles y dos comprobaciones nuevas|
|**Total intentos**|**91**|**71**|**20**|**Resultado vigente:80 casos,71 PASS,9 FAIL**|

No se repitieron casos aprobados. Repeticiones: fallos de automatización corregidos
y diagnóstico de overflow. Los cinco reportes originales conservan todos los intentos.
El consolidado toma último resultado por caso y sustituye el GET inexistente de valoración
por PATCH. Ninguna expectativa se cambió para ocultar los siete defectos funcionales.

Correcciones de tests, no de producto:
- Menú se llama **Reportes**, no el título de pantalla Reportes básicos (`routes.js:74`).
- Etiquetas implícitas de select incorporan texto de opciones: regex por prefijo en Día/Rol/etc.
- `/consultas/{id}/valoracion/` admite PATCH/PUT, no GET (`consultas/api_views.py:449–450`);
  PATCH devuelve403 para administrador. Lectura de detalle permite metadatos200, sin valoración privada.
- Transición clínica directa de cita devuelve409 CONFLICT por diseño (`citas/api_views.py:361–369`),
  no403; se verificó que la cita conserva CONFIRMADA. El contrato antiguo de transiciones
  requiere actualización por su propietario; no se cambió durante QA.

## Cobertura de la misión

| Área | Comprobaciones ejecutadas | Resultado |
|---|---|---|
|A|Credenciales inválidas, login ordinario/superusuario, recarga, dashboard API, menú|PASS|
|B|Listado/búsqueda, alta administrador, detalle, edición, baja/reactivación y recarga|PASS|
|C|Listado, seis búsquedas, alta/detalle/edición/baja/reactivación, persistencia, bloqueo por citas|FAIL solo nombre completo|
|D|Listado/búsqueda, alta/detalle/edición/estado, horarios alta/edición/baja, jornada inválida/solapamiento|Funcional PASS; tres textos FAIL|
|E|Listado/búsqueda/alta/detalle/edición nombre-descripción/precio-duración/estado, cuatro precios inválidos|PASS|
|F|Listado, nombre/nombre completo/servicio, fecha/estado, detalle, reserva/confirmación/reprogramación/cancelación, agenda, ocupado/fuera de jornada|FAIL solo nombre completo|
|G|Lectura/contador, marcar una/todas, recarga, aislamiento entre dos administradores|Ordinario PASS; superusuario sin perfil FAIL|
|H|Activos1/1/1, cinco citas y una por estado, costo final321.45 MXN, promedio4.0/5, clínica excluida en API/UI|PASS|
|I|Rutas de otros roles, valoraciónPATCH, metadatos sin clínica, tratamientoPOST/PATCH, progresoPOST/PATCH, recetasPOST, calificacionesGET/POST, CSRF, sesión/logout|PASS|
|J|11 pantallas a1440×900 y390×844, capturas, errores de consola/red, menú Escape, geometría de controles en tres formularios|Tres listados móviles FAIL; resto PASS|

Matriz de los80 casos: [MATRIZ_QA_ADMINISTRADOR.md](MATRIZ_QA_ADMINISTRADOR.md).
No se prueban otros roles como flujos funcionales completos.
La suite agrupa pasos CRUD en casos compuestos: una operación posterior a una aserción fallida
no se declara aprobada; los fallos actuales son independientes de los CRUD aprobados.
No existe certificación exhaustiva de accesibilidad, superposiciones fuera del viewport,
todos los mensajes ni comparación visual píxel a píxel.

## Incidencias reproducidas

### BUG-001 — Confirmación de horario corrupta
- **Prioridad P3; gravedad baja.** `/fisioterapeutas/1/horarios` → Desactivar en una fila.
- Esperado: **Confirmar desactivación**. Obtenido: **Confirmar desactivaci?n**.
- Origen confirmado en literal React: `frontend/src/features/masters/MasterPages.jsx:461`.
- Evidencia: bloque2, caso `BUG-001`, `BUG-001.png`, captura de fallo y traza saneada.
- Propietario sugerido: frontend maestros/UI (Jairo); no corregido.

### BUG-002 — Pacientes: nombre completo no encuentra registro existente
- **P2; gravedad media.** `/pacientes` → buscar `ÁngelaQA López Prueba`.
- Esperado: paciente sembrado visible. Obtenido: HTTP200, lista vacía/Sin coincidencias.
- Nombre `ÁngelaQA`, apellidos `López Prueba`, usuario, correo y teléfono por separado PASS.
- Origen probable confirmado por lectura: `pacientes/api_views.py:161–168` aplica
  OR de `first_name__icontains` y `last_name__icontains`, sin concatenación/tokenización.
- Evidencia: bloque2, caso `C búsqueda paciente por nombre completo [BUG-002]`.
- Responsable sugerido: backend pacientes (Salazar). No se atribuye defecto general de acentos.

### BUG-003 — Cancelar edición de horario corrupto
- **P3; gravedad baja.** Horarios → Editar una fila.
- Esperado: **Cancelar edición**. Obtenido: **Cancelar edici?n**.
- Literal confirmado: `frontend/src/features/masters/MasterPages.jsx:505`.
- Evidencia: bloque2, caso `BUG-003`, `BUG-003.png`, captura/traza.
- Propietario sugerido: frontend maestros/UI.

### BUG-004 — Citas: nombre completo del paciente no encuentra citas
- **P2; gravedad media.** `/citas` → buscar `ÁngelaQA López Prueba` → Filtrar.
- Esperado: cinco citas sembradas. Obtenido: HTTP200, cero filas.
- Buscar nombre o servicio por separado PASS.
- Origen probable: `citas/api_views.py:147–152`, OR por campos individuales, sin nombre concatenado.
- Evidencia: bloque3, caso `F búsqueda citas nombre completo [BUG-004]`.
- Responsable sugerido: backend citas (Salazar/equipo de citas).

### BUG-005 — Miércoles/Sábado corruptos en horarios
- **P3; gravedad baja.** Horarios: consultar filas y opciones del selector Día.
- Esperado: **Miércoles**, **Sábado**. Obtenido: **Mi?rcoles**, **S?bado**.
- Origen confirmado: `frontend/src/features/masters/MasterPages.jsx:333`.
  Django contiene los nombres correctos (`fisioterapeutas/models.py:51–54`).
- Evidencia: bloque3, caso `BUG-005`, `BUG-005.png`, diff de opciones, captura y traza.
- Propietario sugerido: frontend maestros/UI.

### BUG-006 — Notificaciones de superusuario sin perfil
- **P2; gravedad media; discrepancia de integración/UX, no bypass de permisos.**
- Entrar como superusuario activo sin PerfilUsuario → panel administrador → Notificaciones.
- Esperado desde el flujo administrador: módulo utilizable o capacidad no disponible
  indicada coherentemente antes de ofrecer enlace. La prueba exige la consulta200.
- Obtenido:403 FORBIDDEN, **Se requiere un perfil activo**.
- Administrador ordinario con perfil: consulta, lectura y persistencia PASS.
- Origen: `notificaciones/api_views.py:19–21` requiere perfil; autenticación/dashboard
  permiten superusuario sin perfil. El contrato de complementos sí exige perfil:
  debe acordarse provisión de perfil o ajuste de navegación/contrato, no relajar autorización automáticamente.
- Evidencia: bloque3, caso `BUG-006`, `BUG-006.png`, respuesta JSON saneada y traza.
- Responsables sugeridos: coordinación auth/notificaciones/frontend.

### BUG-007 — Overflow global de listados maestros en móvil
- **P2; gravedad media.** Viewport390×844, abrir `/pacientes`, `/fisioterapeutas`, `/servicios`.
- Esperado: documento≤390px; scroll interno de tabla si hace falta.
- Obtenido: documento506px,521px y506px respectivamente. Captura revisada visualmente.
- Sospecha: `frontend/src/features/masters/masters.css` (toolbar/search/table)
  y su interacción con `features/navigation/navigation.css`. No se afirma regla CSS causal única.
- Evidencia: bloques4 y5, tres casos móviles; `geometry` adjunto con anchos y elementos,
  `pantalla-390.png`, capturas de fallo y trazas.
- Las comprobaciones posteriores de menú, Escape, consola y solicitudes continuaron
  con aserción soft en bloque5 y no produjeron fallos adicionales.
- Propietario sugerido: frontend maestros/UI.

## Evidencias y seguridad

[Índice HTML consolidado](evidencias/admin/index.html) enlaza los cinco reportes HTML reales
de Playwright y sus trazas/capturas. [JSON consolidado](evidencias/admin/resumen.json).
Cada bloque conserva `results.json`, `execution.log` y `test-results/`.
Las rutas exactas de las evidencias por caso están en el JSON/HTML.
Auditoría offline ejecutada:60 ZIP de trazas y2916 eventos inspeccionados,0 hallazgos
de cabeceras sensibles o contraseñas de formulario sin sanear y0 bases archivadas.
Resultado: `evidencias/admin/auditoria-artifactos.json`. Sintaxis de todos los JS/MJS QA
y del lanzador PowerShell verificada; la suite se ejecutó por bloques mediante Node,
sin repetir después la ejecución completa del envoltorio PowerShell.
No se archivaron BD, credenciales, cookies, tokens, storageState ni logs de cuerpos HTTP.
Las trazas se inician después del login, sin snapshots de red/DOM; contraseña y valores de cookies
se sanean antes de adjuntar. Solicitudes relevantes: solo ruta/método/status.

No se observaron excepciones de página ni fallos HTTP inesperados en los casos de interfaz
ejecutados. Los403/409 de pruebas negativas son resultados esperados, no errores ocultados.
La lectura de consulta administrativa y reportes no expone el marcador clínico ficticio.

## Archivos y reproducción

Creados:
- `frontend/e2e/admin/`: diez archivos `*.spec.js`, fixtures, settings/preparación QA,
  lanzador, Vite QA, saneador de trazas y consolidador; `.gitignore` de caché Python.
- `frontend/playwright.admin.config.js`.
- `docs/qa/ADMIN_QA_PROGRESO.md`, este informe, matriz, README, script PowerShell,
  `ULTIMA_EJECUCION_ADMIN.txt` y `evidencias/admin/**`.

Modificados: solo `frontend/package.json` y `frontend/package-lock.json`
para dependencia de desarrollo `@playwright/test`.
`docs/coordinacion/reporte-final.md` ya estaba modificado al inicio y no se tocó.
No se ejecutaron git add/commit/push/reset/clean ni correcciones funcionales.

```powershell
# Desde raíz; detalle en README_ADMINISTRADOR.md
.\docs\qa\EJECUTAR_QA_ADMINISTRADOR.ps1 -Modulo masters -Filtro "nombre completo"
.\docs\qa\EJECUTAR_QA_ADMINISTRADOR.ps1 -Modulo appointments -Filtro "nombre completo"
.\docs\qa\EJECUTAR_QA_ADMINISTRADOR.ps1 -Modulo schedules -Filtro "BUG-"
.\docs\qa\EJECUTAR_QA_ADMINISTRADOR.ps1 -Modulo notifications -Filtro BUG-006
.\docs\qa\EJECUTAR_QA_ADMINISTRADOR.ps1 -Modulo interface -Filtro "390x844"
Start-Process .\docs\qa\evidencias\admin\index.html
```

## Limitaciones y siguiente decisión

Sin bloqueos de entorno pendientes. No se certifica PostgreSQL/concurrencia,
producción/HTTPS, correo, otros navegadores, dispositivos físicos ni otros roles.
Se usó una sola calificación conocida4 y un costo final no cero; no se ejecutó otra
distribución con múltiples calificaciones/costos. Cobertura completa por superusuario
no duplicada: se verificaron login/persistencia y la incidencia de notificaciones.

**No aprobar el administrador hasta resolver y repetir las incidencias.**
Solicitar autorización a Jairo antes de modificar producto; el siguiente trabajo es
asignar los siete defectos a sus propietarios y repetir únicamente los casos afectados.
