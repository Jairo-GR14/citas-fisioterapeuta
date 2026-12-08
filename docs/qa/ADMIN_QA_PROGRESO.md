# QA administrador — continuidad

## Corrección funcional1 — en curso (ddf272f)
- Referencia verificada: main/ddf272fa9da2c958cf7b0713e339ad90dc694361.
- Propietario asignado por Jairo en esta fase: MasterPages.jsx y masters.css;
  solo BUG-001/003/005/007. Backend, API, permisos y BUG-002/004/006 fuera de alcance.
- Cambios locales iniciales: docs/coordinacion/reporte-final.md (NO tocar) y matriz QA
  actualizada a la corrida2026-12-08T05-39-05-586Z-f02bcf1c con71/80.
  Respaldo de matriz conservado en TEMP/opencode/fisio-frontend-fix-6b0467bba71d49e2a0698591e86a326e/.
- Causas: cuatro '?' literales en UTF-8 válido; spans masters-sr-only absolutos sin
  containing block dentro del scroll, cuyos bordes506/521 coinciden con el ancho global.
  Revisados min-width0, grid minmax(0,1fr), flex/formularios y anchos de tablas:
  el scroll interno ya existía; no requiere ocultamiento global ni rediseño.
- Corrección mínima implementada: cuatro literales y position:relative en masters-table-scroll.
- Pendiente de validar; NO declarar corregidos todavía.
- Siguiente: npm run qa:admin:module -- schedules, después -- interface;
  luego npm test y npm run build. Solo si pasan, una ejecución completa npm run qa:admin.
- Bloques focalizados ejecutados sin modificar tests:
  schedules2026-12-08T06-06-49-664Z-95331e63:6/6PASS (tres textos y CRUD/negativos).
  interface2026-12-08T06-07-22-945Z-9eb059b7:22/22PASS (1440x900 y390x844).
  Auditoría de ambas corridas PASS,0 hallazgos. Salida1 del agregador es esperada
  por74/58 casos no seleccionados del plan completo, no por fallos de los módulos.
- Siguiente exacta: npm test; si pasa, npm run build; después una sola suite completa.
- npm test:190/190PASS, sin modificar tests.
- npm run build:PASS (91 módulos); advertencias de bundle>500kB y directivas use client
  de React Router, sin fallos. No se corrigen ni silencian por estar fuera del alcance.
- Condiciones previas satisfechas: iniciar exactamente una suite completa npm run qa:admin.

## FASE2 — infraestructura en perfeccionamiento
- Misma referencia main/ea09958; alcance solo QA/config/dependencias de desarrollo/documentación. No se corrige producto.
- QA-001/002/003: registro de corrida único y módulos por allowlist, plan completo enumerado por Playwright antes de ejecutar, eventos por test/intento y consolidación solo desde registry.json. Dictamen calculado con cobertura obligatoria, categorías y auditoría.
- QA-004: captura automática de secretos durante TODAS las sesiones (requests/responses/cookies antiguas incluidas), almacén privado en TEMP; trazas solo acciones. Capturas enmascaradas/atestadas por hash. Exportador recursivo JSON/HTML/ZIP/base64 y auditoría de TODO el árbol. Histórico fase1 conservado y excluido de futuras publicaciones mediante docs/qa/.gitignore.
- QA-005: npm test, qa:admin, qa:admin:module, qa:admin:assemble, qa:admin:audit y qa:admin:infra añadidos.
- QA-006/007: semilla relativa al día local (finalizadas pasadas, en proceso hoy, reservas futuras), siete citas con oráculo445.00MXN, promedio4. Formularios reales validan cuerpos de seguridad; revisiones exactas en PATCH y recursos elegibles. Snapshot ORM de solo lectura compara hashes de14 tablas antes/después de intentos prohibidos.
- Implementación pendiente de validación, NO se declara aprobada todavía.
- Siguiente: sintaxis, npm ci, npm run qa:admin:infra, npm test, npm run qa:admin (suite completa autorizada para fase2). La nueva corrida se registra automáticamente en ULTIMA_CORRIDA_ADMIN.json (local, ignorado).
- Los resultados80/71/9 y siete bugs de fase1 inferiores son HISTÓRICOS, no resultado de fase2.
- Validaciones preliminares: sintaxis JS/MJS y AST de7 Python PASS; infraestructura5 casos Node (incluye6 Python) PASS. Un primer comando restringido a tests/*.test.js ejecutó145PASS; se amplía npm test a node --test para incluir también las pruebas existentes en src/.
- npm ci raíz: EPERM por DLL nativas bloqueadas (no se detienen procesos ajenos). npm install --ignore-scripts restauró dependencias; npm ci con package/lock idénticos en TEMP/opencode/fisio-admin-npm-ci-6cdc7bc567134b2fbc4a6d3787925f8b PASS,0 vulnerabilidades. No hay nueva dependencia funcional.
- npm test definitivo (node --test):190/190 PASS,0 omitidas,0 fallidas; incluye src y tests sin modificar pruebas React.
- npm run qa:admin:infra ampliado:6/6 Node PASS (incluye6 casos Python). Se añadieron regresiones de registro ajeno/traversal, skipped con begin, bloqueo anotado y retry interrumpido; pendiente repetir este pequeño bloque tras las últimas dos regresiones.
- La suite E2E completa está ejecutándose mediante npm run qa:admin; cada módulo registra su estado en registry.json y publica únicamente export-sanitized auditado. No se usan resultados de fase1 en la consolidación nueva.

### Cierre de FASE2
- Corrida finalizada:2026-12-08T04-26-40-243Z-fd9d4875; referencia main/ea09958.
- Inventario obligatorio verificado:true.80 planificados,80 ejecutados,71PASS,9FAIL;
  omitidos0,bloqueados0,interrumpidos0,no ejecutados0,80 intentos,0 reintentos,0 flaky.
- Los siete bugs funcionales originales siguen reproducidos/documentados; no se corrigieron.
- Infraestructura:6 regresiones Node PASS, incluyendo10 Python PASS;190 React PASS.
- Primer exportado de cinco módulos quedó en cuarentena por MAX_PATH de Windows.
  Corregidas rutas extendidas; se reexportó SIN repetir casos E2E. Cinco recuperaciones
  y errores previos conservados en infrastructureHistory; consolidados previos en consolidation-history/.
- npm run qa:admin:assemble completó consolidación de la misma corrida (sale1 por nueve fallos funcionales).
  npm run qa:admin:audit terminó0:21 árboles inspeccionados,0 hallazgos.
- Evidencia vigente: docs/qa/evidencias/admin-v2/2026-12-08T04-26-40-243Z-fd9d4875/.
  Nuevas corridas y comandos usan automáticamente ULTIMA_CORRIDA_ADMIN.json/latest.json;
  no editar IDs/fechas/rutas. Históricos fase1 conservados y excluidos de futuras publicaciones.
- Siguiente acción exacta: Jairo revisa infraestructura y asigna BUG-001..007.
  No ejecutar correcciones funcionales sin autorización.
- Consulta dinámica desde raíz:
  $latest = Get-Content .\docs\qa\evidencias\admin-v2\latest.json | ConvertFrom-Json
  Start-Process (Join-Path (Join-Path .\docs\qa $latest.path) 'index.html')
- Repetir suite cuando corresponda: cd frontend; npm run qa:admin.
  Solo módulo: npm run qa:admin:module -- security.
  Sin repetir pruebas: npm run qa:admin:assemble; npm run qa:admin:audit.
- Verificación final: sintaxis JS/Python/PowerShell PASS, QA-001..007 y BUG-001..007
  presentes; segunda consolidación idempotente conserva80/71/9, auditoría21 árboles0 hallazgos.
  Puertos QA8017/5187 liberados. Cambios locales ajenos y servidores originales conservados.
- npm ci repetido con package.json y lockfile FINALES en TEMP/opencode/
  fisio-admin-npm-ci-final-019444bd808641639c89b9cacf46c196:PASS,0 vulnerabilidades.

- Referencia: main, ea0995878600615e84c90832f1206a1eb1daca5d.
- Estado inicial: inspeccionados AGENTS.md, perfiles 01/08, contratos y código actual. Cambios locales ajenos preservados.
- Propietario QA: frontend/e2e/admin/**, frontend/playwright.admin.config.js, docs/qa/**; dependencias QA en package/lock.
- Base habitual: NO utilizar. Se preparará SQLite nueva en TEMP/opencode con settings propios y guardia de identidad previa a migrar/sembrar.
- Playwright no instalado al inspeccionar; Node 26.13.1 y Python 3.14.3 disponibles.
- Bloque 1 ejecutado: 6 casos, 5 aprobados, 1 error de selector del test (menú dice Reportes, título dice Reportes básicos); corregido según routes.js, se reejecutará solo A03.
- Evidencia bloque 1: C:\Users\cosca\AppData\Local\Temp\opencode\fisio-admin-e2e-1796700426048 (results.json, html/, capturas y traza saneada).
- Verificado: login ordinario/superusuario sin perfil, rechazo, sesión tras recarga, logout y reportes conocidos (321.45 MXN y promedio4).
- Preparación inicial bloqueada por EMAIL_BACKEND obsoleto con Django MAILERS; corregida exclusivamente configuración QA. BD habitual nunca abierta.
- Archivos: frontend/e2e/admin/{qa_settings.py,prepare.py,run.mjs,vite.qa.mjs,fixtures.js,sanitize_trace.py,auth.spec.js,reports.spec.js}, frontend/playwright.admin.config.js y package/lock (solo Playwright).
- Siguiente acción: implementar/ejecutar maestros, horarios, citas, notificaciones, seguridad e interfaz. Repetir solo A03: node e2e/admin/run.mjs auth.spec.js --grep A03 (desde frontend).
- No se reejecutan las 667/190 pruebas previas: cifras aportadas por usuario, no certificadas por esta ejecución.

## Bloque 2
- Evidencia: C:\Users\cosca\AppData\Local\Temp\opencode\fisio-admin-e2e-1796700525502.
- Ejecutados 23: 15 PASS, 8 FAIL. A03 corregido PASS. Pacientes CRUD y búsquedas simples PASS; profesionales CRUD PASS; servicios CRUD y cuatro precios inválidos PASS.
- Fallos reales: BUG-002 nombre completo no encuentra paciente; BUG-001 y BUG-003 textos corruptos visibles en capturas.
- Fallos de automatización: Día/Rol exactos no coinciden con nombre accesible del select que incluye opciones; corregidos a regex. Repetir solo esos cinco casos afectados (BUG-005 + tres horarios + usuarios).
- Creados appointments.spec.js, notifications.spec.js, security.spec.js, interface.spec.js; pendientes de ejecución.
- Semilla ampliada con consulta y tratamiento reales ficticios para verificar autorización sobre IDs existentes.
- Siguiente: ejecutar bloques independientes, investigar fallos y registrar resultados antes de informe final.

## Bloque 3
- Evidencia: C:\Users\cosca\AppData\Local\Temp\opencode\fisio-admin-e2e-1796700761388.
- Ejecutados32: 27 PASS,5 FAIL. Usuarios/horarios CRUD ya PASS. Reservas, confirmar/reprogramar/cancelar, conflictos de ocupación/jornada PASS. Notificaciones ordinarias y aislamiento entre dos administradores PASS. Guardas React, tratamiento/progreso/receta/calificación y CSRF PASS.
- Fallos reales: BUG-004 nombre completo citas, BUG-005 días corruptos, BUG-006 superusuario sin perfil recibe403.
- Dos supuestos de test incorrectos, no vulnerabilidades: GET valoracion no existe (405; real PATCH/PUT); transición clínica directa se rechaza409 CONFLICT, no403 (citas/api_views.py364-369). Se corrigen método/expectativa documentadamente y se verificará además estado intacto y lectura de consulta sin clínica.
- Siguiente: ejecutar interfaz + estos casos afectados; no repetir27 PASS.

## Bloque 4
- Evidencia: C:\Users\cosca\AppData\Local\Temp\opencode\fisio-admin-e2e-1796700932648.
- Ejecutados25:22 PASS,3 FAIL. Casos corregidos transición409 y valoraciónPATCH PASS; lectura consulta devuelve metadatos200 sin clínica (allowlist verificada).
- Interfaz:11 rutas escritorio PASS,8 móvil PASS,3 listados maestros móvil FAIL por overflow. Captura revisada en navegador evidencia ancho mayor que390.
- Nueva incidencia BUG-007: overflow horizontal global en /pacientes,/fisioterapeutas,/servicios a390x844. Se añadirá geometría para localizar origen; solo repetir3 fallos.
- Se agregan2 casos no ejecutados hasta ahora: edición progreso PATCH y geometría de superposición en formularios. Ejecución completa futura separa módulos en BD nueva para evitar contaminar los agregados de reportes.
- Siguiente comando desde frontend: node e2e/admin/run.mjs interface.spec.js security.spec.js layout.spec.js --grep "390x844 /(pacientes|fisioterapeutas|servicios):|PATCH consultas/.*/progreso|geometría".

## Bloque 5 y consolidación
- Evidencia: C:\Users\cosca\AppData\Local\Temp\opencode\fisio-admin-e2e-1796701067325.
- Ejecutados5:2 PASS,3 FAIL. Edición progresoPATCH y centros de controles visibles de tres formularios a dos resoluciones PASS.
- Overflow confirmado con geometría: pacientes506px, fisioterapeutas521px, servicios506px frente a viewport390px. Menú/Escape/consola/red continuaron comprobándose sin otros fallos.
- Resultado consolidado:80 casos únicos,71 PASS,9 FAIL;7 incidencias (BUG-001 a007);0 bloqueados y0 sin ejecutar dentro de la suite.91 intentos históricos,71 PASS y20 FAIL incluyendo8 errores de automatización corregidos y3 repeticiones diagnósticas de overflow.
- Copias portables de cinco reportes HTML, JSON y192 archivos iniciales de evidencia en docs/qa/evidencias/admin/. No BD ni archivos de credenciales.
- Archivos finales: REPORTE_QA_ADMINISTRADOR.md, MATRIZ_QA_ADMINISTRADOR.md, README_ADMINISTRADOR.md, EJECUTAR_QA_ADMINISTRADOR.ps1, índiceHTML/JSON; scripts assemble.mjs y audit_artifacts.py.
- No servidores QA escuchando en8017/5187 tras finalizar. No código funcional ni agentes modificados.
- Dictamen: NO APROBADO. No repetir casos aprobados. Siguiente acción exacta: Jairo asigna siete incidencias y autoriza correcciones; después repetir solo casos afectados usando comandos del informe.
- Consulta sin ejecutar pruebas: Start-Process .\docs\qa\evidencias\admin\index.html
- Auditoría offline desde raíz: .\.venv\Scripts\python.exe frontend\e2e\admin\audit_artifacts.py
- Auditoría ejecutada:60 ZIP de trazas,2916 eventos,0 hallazgos de cabeceras sensibles/contraseñas fill sin sanear;0 bases archivadas. Resultado en evidencias/admin/auditoria-artifactos.json.
- Verificación offline final: node --check en todos los JS/MJS QA y parser PowerShell del lanzador PASS. El lanzador completo no se volvió a ejecutar para no repetir71 casos aprobados.

## Cierre funcional del administrador — 08/12/2026

- Dictamen: APROBADO.
- Incidencias BUG-001 a BUG-007 corregidas.
- Django: 673 aprobadas, 3 omitidas, 0 fallidas.
- React: 190/190 aprobadas.
- Infraestructura QA: 10/10 aprobadas.
- Playwright administrador: 80/80 aprobadas.
- Corrida: 2026-12-08T06-28-28-218Z-ae655626.
- Auditoria de evidencias: aprobada, 0 hallazgos.
- Compilacion Vite: satisfactoria.
- Sin migraciones pendientes.
- Pendiente: validacion integral de los otros tres roles y PostgreSQL.
