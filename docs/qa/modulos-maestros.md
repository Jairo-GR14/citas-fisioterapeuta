# QA — módulos maestros mock

Fecha: 2026-12-04. Responsable: 08-qa. Verificación ejecutada, no plan.

## Resultado y alcance

- **Node: 96/96 pruebas aprobadas**, 0 fallos, canceladas u omitidas.
- **Edge, maestros: 26/26 grupos aprobados** en última ejecución completa.
- **Edge, regresión sin instrumentación: 33/33 grupos aprobados**.
- **Build aprobado**, 62 módulos, JS 515.23 kB (gzip 171.58 kB), CSS 49.81 kB.
- Sin defecto funcional confirmado abierto. Hay una **intermitencia de foco del
  escenario de error inyectado** que no debe considerarse demostrada como resuelta
  por una repetición verde; véase incidencias.

Leídos AGENTS/perfil08 completos, brief, plan/contrato maestros con enmienda
vigente, contrato UI y reportes 02/03/06/07. Tras la interrupción se releyeron
AGENTS/perfil08 y contratos vigentes. Prevalecen clínica A bloqueada,
profesionales R solo lectura pública activa y correo profesional máximo254.

QA solo creó/modificó `frontend/tests/qa-masters-browser.mjs`,
`frontend/tests/qa-masters-security.test.js` y este informe. No cambió funcionales,
contratos, dependencias, Django, templates, BD, migraciones ni `.env`; no hizo
staging, commits, despliegue ni GitHub. No ejecutó las 483 pruebas Django
históricas ni atribuye seguridad servidor a permisos mock.

## Comandos efectivamente ejecutados

Desde `frontend/`, Node v26.13.1:

```powershell
node --test --test-timeout=15000 tests/architecture-functional.test.js tests/architecture-masters*.test.js tests/qa-masters*.test.js src/features/auth/session-controller.test.js src/features/dashboard/presentation.test.js src/features/navigation/routes.test.js src/features/masters/presentation.test.js src/shared/ui/FormField.test.mjs
npm run build
node tests/qa-browser.mjs
node tests/qa-masters-browser.mjs
```

La última ejecución QA de Node produjo 96 aprobadas, no se utiliza únicamente
el resultado comunicado por Orquestación. Desglose sin sumar vectores como tests:

| Archivo/grupo Node | Aprobadas |
|---|---:|
| architecture-functional | 21 |
| auth/session-controller | 4 |
| dashboard/presentation | 4 |
| navigation/routes | 24 |
| architecture-masters (dominio/casos de uso/repositorios) | 25 |
| architecture-masters-password | 3 |
| masters/presentation | 5 |
| shared/ui/FormField SSR | 5 |
| qa-masters-security | 5 |
| **Total** | **96** |

Las 34 anteriores eran 21+4+4+5; navegación ahora tiene24, por lo que ese
subconjunto es53, no34. Los tres tests password ejecutaron el contraste
**22.329 vectores**, corpus público19.640 entradas únicas y Unicode Python16.0.0.
El arnés de referencia usa Python stdlib, no importa ni ejecuta Django.

Build conserva avisos no fatales de chunk >500kB y dos directivas `use client`
de React Router. No se silencian ni modifican configuración/dependencias.

## Evidencia reproducible local

Carpeta base: `C:\Users\cosca\AppData\Local\Temp\opencode\`.

| Ejecución | Carpeta y resultado |
|---|---|
| Maestros final, tras reanudación | `fisio-masters-1796444797329`: results.json, 26/26 |
| Regresión final no instrumentada | `fisio-qa-1796444869475`: results.json, 33/33 |
| Maestros anterior, intermitencia conservada | `fisio-masters-1796444687689`: 24/26, dos fallos descritos abajo |
| Maestros antes de ampliar validaciones | `fisio-masters-1796437238064`: 24/24; no sustituye final26 |
| Regresión previa | `fisio-qa-1796437324966`: 33/33 |

Cada results.json contiene nombres de grupos, pass/error, peticiones observadas
y excepciones de runtime. Capturas y perfil NUEVO aislado quedan en TEMP, no en
el repositorio. No se capturaron contraseñas introducidas en pantallas de alta
ni se escribieron snapshots de claves. Solo datos y cuentas demo ficticios.

Ambos arneses levantan su propio Vite y Edge headless con CDP/WebSocket nativo,
sin Playwright/dependencias. Cierran servidor/browser propios en `finally`.
Tras interrupción, la consulta acotada de procesos de este arnés/perfiles
fisio-masters no encontró procesos residuales; no se terminó navegador personal.

### Instrumentación declarada

`qa-browser.mjs` se ejecutó **intacto y sin transform** contra la aplicación.
El arnés maestros añade un plugin Vite **solo en memoria del servidor QA**:
la instancia singleton congelada se expone a sus consumidores mediante una copia
superficial mutable que mantiene los mismos métodos originales. Esto permite
envolver `listServices/createService` para rechazos, vacío y respuestas diferidas.
No se altera ningún archivo funcional ni store/fixture para fabricar resultados.
La mayoría de operaciones usa los métodos reales; los grupos con inyección lo
indican en sus nombres. No se atribuyen esos errores a una API real ni a hooks
de error existentes en la UI. La regresión33 prueba además la app no instrumentada.

## Matriz requisito → evidencia → resultado

A=Administrador, R=Recepción, F=Fisioterapeuta, P=Paciente.

| Requisito | Node | Edge maestros | Resultado/límite |
|---|---|---|---|
| Lista/búsqueda/detalle pacientes A/R; F relacionados; P solo propio | permisos, búsquedas, DTOs | A busca sin coincidencias/limpia/detalle; R alta/detalle; F lista2 relacionados y detalle; P propio/ID ajeno/lista denegada | PASS; no búsqueda paciente separada R/F en Edge |
| Pacientes alta/editar A/R | validación, duplicados y cuenta atómica | altas A/R reales, edición teléfono/dirección, éxito y ausencia de claves en edición | PASS |
| Paciente baja A no destructiva/no reactivar | bloqueo por citas y tres flags | alta A→editar→desactivar→detalle inactivo, sin eliminar/reactivar | PASS |
| Bajas P/F por citas | EN_PROCESO pasado; programada hoy hora pasada/futura, confirmada futura; cancelada/finalizada/ayer no bloquean | intento sobre patient-1/physio-1 devuelve conflicto | PASS; combinatoria de fechas es Node, no todas en Edge |
| Profesionales alta/editar/estado solo A | matriz de writes válidos rechazados R/F/P | A alta/edición/baja/reactivación/baja; R/F/P rutas de alta denegadas y sin controles edición | PASS |
| expectedActive obsoleto profesional | conflicto explícito | llamada del caso de uso desde CDP con expectedActive anterior tras baja | PASS; conflicto por servicio, no simulación de dos pestañas |
| Profesionales activos R/F/P y contacto mínimo | actividad triple, DTO sin email/teléfono/username R/P, F propio | alta A dejada inactiva ausente R/F/P; IDs directos no encontrados; F propio con contacto y ajeno sin él | PASS |
| Directorio/servicios buscar y detalle cuatro roles | búsqueda de campos permitidos | A lista/busca/detalle; R/F/P buscan sin coincidencias, limpian, detalle | PASS |
| Jornadas activas solo referencia | DTO exacto/orden/días y roles | R ve2 jornadas y aviso exacto, sin reservas/gestión/contacto | PASS; disponibilidad calculada no implementada ni probada |
| Servicios A alta/editar/activo, R/F/P activos | permisos, nombres duplicados, exactitud | A crea19.99/60, edita90, vacía duración conserva90 y desactiva; no visible por lectores | PASS |
| Clínica A sin DTO/campo; payload POLICY_REQUIRED; R nunca | DTOs/payload/propiedad y conservación por omisión | A detalle sin clínica, aviso bloqueado y payload rechazado; R ausencia UI/payload FORBIDDEN; F relacionado/P propio antecedentes autorizados | PASS; no escritura clínica ni historial completo |
| Alta valida contraseña común/similar/numérica/min8/confirmación y trim | corpus y22.329 vectores, trim y NUL | formulario paciente rechaza4 ejemplos, confirm distinta, fecha futura y correo demo duplicado con foco de campo | PASS; trim y límites exhaustivos no todos repetidos en UI |
| Email profesional254, fechas/calendario, duplicados/cédula/nombre y límites | schemas, unicidad global/exclusión propia | correo duplicado real en alta y datos generales editados | PASS Node;254/255, calendario imposible y cédula duplicada no probados en Edge |
| Precio decimal exacto/duración opcional | límites/gramática, create60/edit conserva y no modifica citas |19.99 y60→90→vacío90 en UI | PASS |
| Sin nuevo login/credenciales en catálogos/DTOs | altas P/F y rechazo login nuevo; escaneo recursivo QA de DTO/dashboard; puerto sin claves | Web Storage/cookies vacíos | PASS; no afirmación de borrado físico de memoria JS |
| Store único/dashboard/logout/recarga | alta cambia count, nombres agenda, seed nuevo, bajas conservan total | count6 tras alta A aun desactivado; logout/login conserva servicio; recarga paciente vuelve5 y sesión perdida | PASS |
| Lecturas loading/vacío/error/reintento | escenarios y errores | carga real listas, sin coincidencias real; error/vacío lista servicios inyectados, reintento real | PASS; vacío sin filtro inyectado, no vaciado funcional |
| Descarte respuesta/error obsoletos | sesión/carreras/ABA | error diferido de lista tras cambiar a detalle no aparece; éxito de búsqueda anterior no reemplaza nueva | PASS; respuesta diferida inyectada |
| Escritura fallida/reintento, resumen/foco | validación/errores | rechazo inyectado→resumen enfocado→reintento real | PASS final, intermitencia conservada |
| Cancelar sin guardar/busy/doble submit/success | atomicidad/carrera | cancelar alta sin fila nueva, doble requestSubmit bloquea/busy y alta única, éxito enfoca status | PASS; doble envío probado alta paciente A |
| Logout durante mutation no commit | guardia dentro commit y ABA | crear servicio y logout inmediato; relogin sin fila; catálogo previo conservado | PASS |
| Teclado/foco/320px/reduced motion | SSR asociaciones | Escape restaura botón menú, foco primer campo/resumen/status, etiquetas, overflow documento, media reduce | PASS para escenarios ensayados; sin lector de pantalla |
| Cero API de datos, almacenamiento o excepciones | límites de capas y escaneo DTO | Network CDP y storage/cookie vacíos; excepciones runtime0 | PASS; assets/Vite/fuentes no son API negocio |

### Grupos exactos del navegador maestros (26)

1–3. A pacientes/fisioterapeutas/servicios: loading/lista/búsqueda/vacío/detalle.
4. Clínica A UI/DTO/payload.
5. Errores asociados/foco primer campo/cancelar paciente A.
6. Validadores de alta, confirmación, fecha y duplicado global.
7. Alta paciente A doble submit/busy/éxito/edición/baja sin borrar/reactivar.
8. Bloqueos por citas paciente y profesional.
9. Profesional A alta/editar/baja/reactivar/expectedActive.
10. Servicio A centavos/default60/blank conserva90/actividad.
11. Lectura inyectada error/reintento/vacío/error obsoleto.
12. Escritura inyectada error/foco/reintento.
13. Éxito de búsqueda obsoleta diferida.
14. Logout durante escritura real/catálogo/dashboard.
15. Paciente alta/edición R y clínica denegada.
16–17. R lecturas activas y rutas de escritura denegadas.
18. R jornadas solo referencia.
19–20. F lecturas activas y rutas de escritura denegadas.
21. F pacientes relacionados y contacto profesional propio.
22–23. P lecturas activas y rutas de escritura denegadas.
24. P expediente propio/ID ajeno/lista general denegada.
25. Maestros320px/Escape/foco/reduced motion.
26. Recarga/store/sesión/storage/red/runtime.

## Incidencias y correcciones del arnés

1. **Expectativa antigua, no defecto producto:** exigir exactamente4 métodos de
   services contradice los15 nuevos aprobados. Arquitectura, con autorización
   expresa de Orquestación, actualizó únicamente su aserción; QA no tocó ese
   archivo. Las21 regresiones pasan en la ejecución final.
2. **Arnés QA corregido:** texto real «Registro no encontrado» (no el texto
   supuesto), F sí ve contacto propio y singleton congelado no admite asignación
   directa. Se corrigieron expectativas y se declaró fachada de inyección.
   Primer intento ampliado comprobaba foco antes de requestAnimationFrame; ahora
   espera la condición de foco, sin relajar el resultado exigido.
3. **Intermitencia pendiente QA-M01, propietarios de seguimiento 08-qa/06-crud:**
   ejecución `1796444687689` tuvo timeout al exigir foco del resumen tras rechazo
   inmediato inyectado. El test se detuvo antes de restaurar createService y crear
   «QA retry», por lo que el grupo siguiente falló por falta de ese registro.
   Nueva ejecución completa `1796444797329` pasó26/26 sin cambiar funcionales;
   no permite asegurar causa o resolución definitiva. Se comunicó a
   Orquestación al observarlo. Severidad provisional baja de fiabilidad/accesibilidad
   del escenario instrumentado, **no defecto funcional confirmado**. Reproducir
   ejecutando repetidamente el arnés y revisar activeElement/visibilidad/captura
   que el arnés ahora conserva si falla. No se delegó una corrección funcional a
   ciegas ni se declara ausencia absoluta de intermitencias.
4. Primera ejecución conjunta quedó esperando un test de Arquitectura mientras
   su autor ajustaba avance de microtareas. Se terminó exclusivamente el árbol
   de proceso propio PID21448 y se reejecutó con timeout15000. Una ejecución
   ampliada fue interrumpida explícitamente por usuario: no se cuenta como suite
   completa. Las ejecuciones finales anteriores sí concluyeron normalmente.

## Revisión visual efectivamente realizada

Se abrieron con herramienta de lectura, no solo se generaron:

- `fisio-masters-1796437238064/desktop-patient.png`: jerarquía clara, datos generales
  y aviso clínico bloqueado, acciones distintas de historial futuro.
- De la ejecución final maestros: `desktop-service.png`,
  `mobile-masters-320.png`, `mobile-patient-form-320.png`.
- De la regresión final: `mobile-paciente-320.png`; previamente se abrió
  `fisio-qa-1796437324966/desktop-administrador.png`.

Resultado visual: teal/stone coherente, etiquetas legibles, aviso de alta visible,
formulario en una columna a320, menú y foco visibles. La tabla móvil requiere
desplazamiento horizontal **interno**, no desborda el documento según DOM.
La captura de formulario es un recorte del viewport tras navegación/foco, no una
imagen completa de todos sus campos. No se certifica revisión de capturas no
abiertas, todas las resoluciones, contraste automatizado ni lector de pantalla.

## Pasos manuales complementarios / límites

1. Con cuentas demo públicas, repetir alta y edición P como A/R; cancelar y
   provocar duplicado; verificar foco tras cada error con teclado/lector real.
2. A crea profesional sin citas, baja/reactiva; R verifica que no gestiona ni
   recibe contacto y solo consulta jornadas de referencia. F compara perfil
   propio/ajeno y paciente relacionado/no relacionado. P compara expediente
   propio/ajeno y ausencia de lista general.
3. A crea servicio, cambia90 y deja duración vacía; comprobar conserva90, precio y
   catálogo activo/inactivo por rol. Cerrar sesión conserva; recargar reinicia.
4. Repetir QA-M01 con diagnóstico antes de decidir cambio funcional. Completar
   lector de pantalla, teclado en todos los controles, dispositivos/navegadores
   adicionales y todas las combinaciones de escritura/ruta; no se afirma esa
   cobertura exhaustiva de navegador aquí.

No existe certificación API/backend ni disponibilidad reservable; futura
integración deberá repetir validación/roles/propiedad y política en servidor.
Se acepta evidencia de flujos mock probados con los límites anteriores, no
aprobación universal de todo el alcance futuro del brief.
