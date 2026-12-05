# Fase de módulos maestros — Pacientes, Fisioterapeutas y Servicios

## Encargo y límites

El usuario solicita listados, búsqueda, detalle, creación, edición y gestión de
estados según las reglas documentadas, con repositorios mock y datos ficticios.
Se mantienen los cuatro roles y el sistema visual vigente. No hay autorización
para cambiar Django, migraciones, PostgreSQL ni templates originales, ni conectar
una API real. La decisión previa «Mocks primero» continúa vigente.

**Condición previa explícita:** verificar tablas de formularios y publicar
contratos antes de programar. Las dudas esenciales deben bloquear la operación
afectada, sin inventar validaciones. Este documento inicia la coordinación, no
declara cumplidas esas condiciones.

## Fase previa de verificación

1. Arquitectura contrasta tablas con formularios, modelos, vistas y templates
   originales; publica `contrato-modulos-maestros.md` y su reporte.
2. CRUD contrasta las pantallas, navegación y campos, especialmente la tabla
   pendiente de Fisioterapeutas; entrega `docs/contratos/crud/verificacion-maestros.md`.
3. Orquestación revisa consistencia, decisiones esenciales y alcance habilitado.
   Si hay bloqueos, se registran y se consultan antes de implementar lo afectado.
4. Solo después se habilitan UI, repositorios, pantallas y navegación con
   territorios sin solapamiento.

## Propietarios previstos

| Responsable | Territorio exclusivo |
| --- | --- |
| Arquitectura | Contrato maestros, reporte 02-maestros; después de aprobación: domain/application/infrastructure/di y tests de arquitectura maestros |
| UI | shared/ui, styles.css, contratos UI y reporte 03-maestros |
| CRUD | Verificación de pantallas, reporte 06-maestros; después de aprobación: features/masters y sus pruebas/CSS locales |
| Navegación | App y features/navigation, reporte 07-maestros |
| QA | Tests qa de maestros e informe docs/qa/modulos-maestros.md |
| Orquestación | Este plan y consolidación del reporte final |

No se modifica autenticación ni dashboards sin asignar el cambio a su propietario.
La infraestructura HTTP no se transfiere ni se implementa.

## Puntos de verificación obligatorios

- Alcance por rol y propiedad, tanto en rutas como en casos de uso mock.
- Tabla completa por formulario y reglas centrales, sin límites arbitrarios.
- Alta de cuenta/perfil asociada a paciente o profesional, validadores de
  contraseña y tratamiento de credenciales ficticias.
- Política clínica administrativa y gestión de profesionales por recepción,
  identificadas previamente como decisiones pendientes.
- Desactivación no destructiva y bloqueos por citas; no inventar reactivación
  cuando no existe como operación documentada.
- Servicios: precio decimal exacto y duración opcional según formulario actual;
  omisión en alta utiliza 60, omisión en edición conserva la duración previa.
- Consistencia de catálogos y dashboards, respuestas obsoletas, duplicados y
  errores de escritura; no crear almacenes independientes contradictorios.
- Datos mínimos por rol: ocultar controles no basta si el DTO expone datos ajenos
  o clínicos no autorizados.

## Aceptación posterior

Pruebas reproducibles de dominio/casos de uso, regresión de la etapa anterior,
flujos en navegador con los cuatro roles y escenarios de carga/vacío/error,
validación y bloqueo, además de `npm run build`. QA solo declara lo ejecutado;
la compilación no sustituye flujos ni seguridad servidor. Las 483 pruebas Django
permanecen como evidencia histórica intacta, no como una nueva ejecución.

Skill `ui-ux-pro-max` no disponible en este entorno; no se atribuirá su uso.

## Decisiones explícitas posteriores a la verificación

El usuario respondió a los bloqueos antes de iniciar código de esta fase:

- **Administrador:** acceso a antecedentes médicos permanece bloqueado. Se
  implementan datos generales sin exponer ni modificar ese campo para A.
  Recepción nunca lo recibe; no se amplían otros permisos clínicos.
- **Recepción:** solo consulta profesionales activos y sus horarios disponibles
  para gestionar citas. No crea, edita, activa ni desactiva profesionales; esas
  escrituras corresponden exclusivamente a Administrador. Esta decisión difiere
  del comportamiento Django y debe documentarse para futura API, sin tocar backend.
- **Altas mock:** aprobada réplica verificable de los cuatro validadores Django,
  sin dependencias nuevas. Las claves se descartan; no hay nuevo acceso demo ni
  envío/entrega de credenciales. Aviso explícito en pantalla.
- **Correo profesional:** máximo 254 aprobado, aunque el formulario heredado
  admite 320; se alinea con el modelo de cuenta.

Orquestación acepta el contrato técnico propuesto con estas enmiendas, incluidos
DTO mínimos, detalle de servicio con campos existentes, rutas/exports, memoria y
catálogo único. Arquitectura actualiza primero el contrato maestro para publicar
la versión estable consumida por los demás agentes.

La consulta de horarios se acota a jornadas activas de referencia procedentes de
datos ficticios y campos verificados: no promete turnos libres ni reserva. La
disponibilidad calculada por fecha/servicio y gestión de jornadas siguen fuera
de este encargo, y deben figurar claramente como pendientes.

### Territorios funcionales ratificados

- Arquitectura: `domain/**`, `application/**`, `infrastructure/**`, `di/**`,
  `tests/architecture-masters*.test.js`, README y sus documentos.
- UI: `shared/ui/**`, `styles.css`, contratos UI y reporte propio.
- CRUD: `features/masters/**`, tests/CSS dentro de ese territorio y reporte propio.
- Navegación: `app/App.jsx`, `features/navigation/**`, tests locales y reporte propio.
- QA: `tests/qa-masters*.mjs`, `tests/qa-masters*.test.js` e informe propio.

No se habilitan cambios de archivos de Autenticación ni Dashboard. Las nuevas
lecturas de catálogos alimentan sus casos de uso existentes mediante Arquitectura;
una modificación de presentación ajena se reasignaría antes de realizarla.
