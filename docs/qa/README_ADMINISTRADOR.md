# QA E2E administrador — infraestructura v2

React/Vite real en5187 → Django real en8017, Edge/Chromium headless.
Sesión Django y CSRF habilitados. Sin mocks ni simulación de respuestas.
No modifica servidores ajenos, código funcional, agentes ni base habitual.

## PowerShell / npm

Desde `frontend`:

```powershell
npm ci
npm test                            # TODAS las190 pruebas React/Node existentes
npm run qa:admin:infra               # contadores, dictamen y política de evidencias
npm run qa:admin                     # suite completa; módulo por BD aislada
npm run qa:admin:module -- security  # un módulo; NO aprueba el plan completo
npm run qa:admin:module -- schedules --grep BUG-005
npm run qa:admin:assemble            # consolida solo la última corrida registrada
npm run qa:admin:audit               # audita sus fuentes saneadas y publicación completa
```

Módulos: `auth`, `users`, `masters`, `schedules`, `appointments`, `notifications`,
`reports`, `security`, `interface`, `layout`.
No hay que editar IDs, fechas, directorios ni código entre corridas.
El código de salida de ejecutar/consolidar es1 si el dictamen no aprueba;
el de auditar es0 si no hay hallazgos, independientemente de fallos funcionales.

Para seleccionar una corrida anterior registrada, sin mezclarla con la última:

```powershell
npm run qa:admin:assemble -- --registry "C:\ruta\TEMP\corrida\registry.json"
npm run qa:admin:audit -- --registry "C:\ruta\TEMP\corrida\registry.json"
```

La ruta se obtiene de la salida del ejecutor o del puntero local
`docs/qa/ULTIMA_CORRIDA_ADMIN.json`, no se escribe dentro del código fuente.
No combinar módulos manualmente: una llamada completa ya los recorre todos.

Desde la raíz también puede utilizarse:

```powershell
.\docs\qa\EJECUTAR_QA_ADMINISTRADOR.ps1
.\docs\qa\EJECUTAR_QA_ADMINISTRADOR.ps1 -Modulo masters -Filtro "nombre completo"
```

Requisitos: Node compatible con Vite, Python/Django en `.venv`, Microsoft Edge instalado.
`npm ci` requiere que los archivos nativos de node_modules no estén bloqueados.
En la validación local hubo EPERM por procesos existentes: no se detuvieron.
Se comprobó `npm ci` con package/lock idénticos en una carpeta nueva bajo TEMP/opencode.

## Corridas, plan y contadores

`run.mjs` crea un ID con fechaUTC y UUID y registra **inmediatamente** cada módulo,
su selección, estado, código de salida y causa de bloqueo. Enumera primero mediante
Playwright todos los casos obligatorios, incluidos los que no se seleccionan en una
invocación parcial. El reporter registra comienzos, finales e intentos por ID de test.

`assemble.mjs` solo consume ese `registry.json`, valida pertenencia a la corrida y
lee sus eventos saneados; no busca carpetas antiguas ni tiene IDs históricos escritos.
Cada campaña conserva su directorio propio e inmutable de módulos. Las evidencias
de fase1 permanecen en `evidencias/admin/`, pero se excluyen de publicación futura
por no tener las garantías de v2.

Definiciones:
- **Planificados:** inventario completo de casos obligatorios de la suite, antes de ejecutar.
- **Ejecutados:** casos con al menos un intento no omitido o comienzo interrumpido.
- **Aprobados/fallidos:** último intento por caso; timeout cuenta como fallo.
- **Omitidos:** skipped explícito. No equivale a aprobado.
- **Bloqueados:** selección sin ejecución por fallo de preparación/servidor o bloqueo declarado.
- **Interrumpidos:** resultado interrupted o test comenzado sin resultado final.
- **No ejecutados:** casos del plan sin intento ni bloqueo comprobado (por ejemplo, módulos no seleccionados).
- **Intentos/reintentos:** se conservan por separado; no aumentan los casos únicos.
- **Flaky:** último intento aprobado pero con fallo previo; impide aprobación estricta.

Sin inventario verificable, la cobertura pendiente se informa desconocida (`null`),
no se inventa cero. Un fallo de infraestructura o de auditoría impide aprobar.
Solo se aprueba con todos los obligatorios ejecutados y aprobados, sin fallos,
omisiones, bloqueos, interrupciones, pendientes ni flakiness.

## Datos y seguridad

- Configuración por allowlist de settings estructurales; **no hereda** DB, clave,
  cache, correo, storage ni servicios de producción. Entorno de procesos filtrado.
- SQLite nueva por módulo en `$env:LOCALAPPDATA\Temp\opencode\fisio-admin-e2e-*`.
  Marcador/ruta/PRAGMA verificados antes de migrar o escribir. Se niega a reutilizar BD.
- Correo/cache en memoria, ficheros en TEMP, sesión en SQLite QA; Vite no carga `.env`
  habitual. No se desactiva CSRF.
- Finalizadas en el pasado, en proceso hoy y reservas futuras respecto al día de la clínica.
  Dos finalizadas con costo321.45+123.55=445.00MXN; una calificación4/5.
- Los cuerpos negativos son válidos según formularios/API, con recursos elegibles y
  revisiones exactas. Un oráculo ORM `PRAGMA query_only=ON` compara hashes y cantidades
  de14 tablas antes/después de intentos prohibidos, sin exponer sus registros.
- No se ejecutan flujos completos de pacientes o fisioterapeutas; solo se siembran datos.

## Evidencias y exportación cerrada

Raw, logs de servidores, DB, secretos y sesiones quedan **solo en TEMP privado**.
Un almacén privado conserva contraseña aleatoria y TODOS los secretos observados
en solicitudes/respuestas, incluidos CSRF renovados, cookies anteriores y posteriores
a logout y cabeceras de autorización. No depende de las cookies finales.

Las trazas contienen acciones, sin snapshots de DOM/red, imágenes ni fuentes.
Las capturas usan una envoltura que enmascara inputs/textarea, comprueba que no haya
secretos conocidos visibles y registra hash/política. Las imágenes sin atestación se
rechazan; no se afirma OCR universal ni detección visual infalible de secretos desconocidos.

El exportador trata recursivamente JSON, texto/logs/adjuntos, ZIP de trazas, base64 de
adjuntos y ZIP embebido del HTML Playwright. Redacta valores conocidos (también versiones
codificadas) y claves/cabeceras sensibles por estructura. No publica storageState ni BD.
La auditoría inspecciona TODOS los archivos, sus hashes, ZIP/HTML/adjuntos e imágenes
contra el registro privado de esta corrida. Un fallo pone la evidencia en cuarentena.

Publicación permitida: `docs/qa/evidencias/admin-v2/<ID>/`, con `audit.json`.
Cada módulo incluye reporte HTML, resultados, eventos, trazas y capturas saneados.
`resumen.json` contiene contadores/dictamen; `corrida.json` es un registro por allowlist
sin rutas privadas, entorno ni secretos. `latest.json` señala la publicación más reciente.

Consultar sin volver a probar:

```powershell
# Desde raíz: localizar el reporte de la última corrida sin escribir IDs.
$latest = Get-Content .\docs\qa\evidencias\admin-v2\latest.json | ConvertFrom-Json
Start-Process (Join-Path (Join-Path .\docs\qa $latest.path) 'index.html')
```

## Exclusiones y límites

No publicar `__pycache__`, `.pyc`, SQLite/DB, `.env`, archivos privados, credenciales,
storageState/cookies, temporales ni fuentes raw. Las reglas específicas están en
`frontend/e2e/admin/.gitignore` y `docs/qa/.gitignore`.
Solo los logs de ejecución ya saneados dentro de `admin-v2` tienen excepción a la
regla global `*.log`, para mantener íntegros los manifests publicados.
Los registros de TEMP se conservan para reproducción local, no se incorporan a Git.
Los manifests de saneamiento no equivalen a una firma criptográfica de terceros.

Sin certificación PostgreSQL/concurrencia, producción/HTTPS, otros navegadores,
dispositivos físicos, OCR ni todos los píxeles de la interfaz.
