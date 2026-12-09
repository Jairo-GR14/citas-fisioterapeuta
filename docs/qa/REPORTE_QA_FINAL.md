# Regresión final Fisio-Citas — 8 de diciembre de 2026

Versión funcional probada: `de4686246b56e13ed58cbd1d0652ca1b81936550`. Las siguientes cifras corresponden al plan ejecutado, no a una certificación exhaustiva de seguridad ni a casos de prueba necesariamente independientes.

| Suite | Aprobadas / ejecutadas | Resultado |
|---|---:|---|
| Django global, PostgreSQL 16 aislado | 697/697 | OK, 248.489 s |
| React, Node test | 200/200 | OK |
| Administrador E2E | 80/80 | APROBADO |
| Recepcionista E2E | 89/89 | APROBADO |
| Fisioterapeuta E2E | 61/61 | APROBADO |
| Paciente E2E | 46/46 | APROBADO |
| Integral E2E | 1/1 | APROBADO (10 etapas) |
| **Total del plan** | **1174/1174** | **APROBADO** |

Campañas E2E (2026-12-08, UTC):

- Administrador: `23-09-01-522Z-1f07d574`, auditoría 21 árboles, 0 hallazgos.
- Recepcionista: `23-13-31-298Z-bfbed935`, auditoría 21 árboles, 0 hallazgos.
- Fisioterapeuta: `23-23-29-359Z-1bfe2dec`, auditoría 21 árboles, 0 hallazgos. La preparación anterior se bloqueó con el contenedor QA detenido; no ejecutó casos. Se inició el contenedor y la nueva campaña aprobó los 61 casos sin reintentos.
- Integral: `23-19-03-382Z-fd4bc14c`, auditoría 3 árboles, 0 hallazgos.
- Paciente: `23:31:38.718Z`, Chromium, 37 funcionales y 9 responsive, 73.512 s, cero reintentos, SQLite aislada. El primer empaquetado no incluyó capturas; se corrigió el lector de adjuntos y se regeneró el paquete sin repetir casos. Dictamen APROBADO, código de salida real de Playwright 0.

## Evidencia del paciente

Archivo externo: `FisioCitas_QA_Paciente_de46862_EVIDENCIAS_20261208_173752.zip`. SHA-256: `3be671c5cf835ec867c02418103b5bf42accdfe72dbf07ecfe58ae594c5fd468`. ZIP íntegro, 46 IDs coincidentes con el plan, 46 PNG válidos y 46 hashes internos correctos; 35 contenidos de imagen distintos. No se incorporan las capturas ni las bases QA al repositorio. Se conserva el paquete externamente.

## Alcance y límites

- Se aprobaron también las pruebas dirigidas de cuentas, reportes y recuperación, y la compilación React. No se suman de nuevo al total.
- Docker local: web, backend y PostgreSQL saludables, acceso loopback. No es despliegue público.
- La recuperación usa correo de captura local; SMTP real, datos auténticos de contacto y controles de seguridad para exposición pública pendientes de configuración.
- Al cerrar la campaña automatizada, la comprobación manual aún estaba pendiente; véase la actualización posterior al final de este documento. No todos los flujos nuevos tienen una prueba E2E específica.
- Se cierra la suite publicada de fisioterapeuta de 61 casos; el caso adicional mencionado por Kevin no se suma sin evidencia revisada.
- Fixtures del paciente con fechas fijas de diciembre de 2026: actualizar fechas y expectativas antes de una campaña posterior al 20 de diciembre.
- La suite de Juan se incorpora con adaptaciones de portabilidad y evidencias, sin modificar el código funcional ni alterar los criterios de aprobación.

### Actualización manual del despliegue local (8 de diciembre de 2026)

Se observó el acceso al panel administrativo y al catálogo de pacientes, la apertura de reportes detallados, la consulta de perfil, el contacto prioritario sin canales configurados y la recuperación de contraseña mediante correo local, con acceso posterior al panel de paciente y rechazo del enlace reutilizado. No se incluyen capturas con datos personales ni tokens. Quedan sin confirmación manual específica el guardado/recarga del perfil, las consultas de los cinco reportes y un nuevo registro público. Las cifras de regresión automatizada anteriores no cambian.
