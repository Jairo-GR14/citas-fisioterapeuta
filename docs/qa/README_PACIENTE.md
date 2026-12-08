# QA paciente — integración de la entrega de Juan

Origen: entrega definitiva v2, commit `041d3e4cbef14978c332a5faf3721f1a785320b4`, 46/46 reportadas (37 funcionales y 9 responsive), 82 hashes verificados. No se incluye la base histórica ni capturas antiguas. El resultado anterior no acredita la versión actual.

Desde la raíz, con el entorno virtual del proyecto activo, instalar Chromium si hace falta (`node frontend/node_modules/@playwright/test/cli.js install chromium`). Ejecutar:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File frontend/e2e/paciente/run.ps1 -ExpectedCommit de46862
```

Para otra revisión, indicar su commit explícitamente. La ejecución requiere puertos 8018 y 5173 libres, crea SQLite fuera del repositorio y solicita una contraseña ficticia temporal. No modifica la BD de despliegue. El ZIP resultante está en Descargas; no publicar capturas sin revisar. Los originales de trabajo quedan en TEMP. Las tres pruebas JS de Juan y los fixtures no cambian; se adaptan la ubicación del lanzador, el entorno virtual y la consolidación. Los datos de prueba tienen fechas fijas de diciembre de 2026; esta integración es para la campaña actual (antes del 21 de diciembre). Para campañas posteriores se deben actualizar conjuntamente fechas y expectativas, sin reducir cobertura. Resultado de la ejecución nueva (2026-12-08, `de46862`): **46/46 APROBADO**, 37 funcionales y 9 responsive. SQLite aislada, Chromium, cero reintentos, 46 capturas y hashes verificados. El empaquetador se corrigió para admitir adjuntos PNG en base64 sin volver a ejecutar las pruebas. Ver `REPORTE_QA_FINAL.md`.
