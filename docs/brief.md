# BRIEF DEL PROYECTO — Sistema web de gestión de citas para una clínica de fisioterapia

**Estado:** requisitos funcionales del caso presentado; versión de planificación para los nueve agentes, no autorización para modificar la aplicación.  
**Fuente principal:** `docs/referencias/Actividad_03_Caso_de_estudio_PRESENTADO.pdf` (23 páginas; caso presentado por el equipo).  
**Referencia visual y de comportamiento:** `docs/referencias/templates_originales/` (81 plantillas HTML extraídas de la versión anterior del proyecto Django).  
**Regla:** en caso de contradicción, distinguir el objetivo del caso presentado, el comportamiento de código previo y los requisitos de nuevos agentes. Elevar cambios al usuario; nunca fingir que el documento prescribe endpoints o validaciones no descritas.

## 1. Objetivo y problema

La clínica administra citas y atención manualmente; esto provoca dificultades con disponibilidad, agendas duplicadas, registros y seguimiento. Se necesita una aplicación web para organizar usuarios, pacientes, fisioterapeutas, citas, horarios, tratamientos y evolución del paciente. Cada rol solo consultará o modificará lo que le corresponda. Fuente: páginas 3–5.

## 2. Roles previstos (páginas 7–11)

| Rol | Facultades derivadas del documento | Restricciones |
| --- | --- | --- |
| **Administrador** | Alta/edición/desactivación de cuentas; asignación de roles y permisos; gestión de fisioterapeutas y recepcionistas; informes; servicios, precios, horarios y supervisión global | Las operaciones sobre datos clínicos requieren autorización y una política expresa; no confundir administración con acceso irrestricto a notas clínicas |
| **Recepcionista** | Registro de pacientes; información general y contacto; agendar, confirmar, reprogramar y cancelar citas; agenda de profesionales, motivos y precios | No puede modificar diagnósticos, tratamientos o notas de evolución |
| **Fisioterapeuta** | Pacientes asignados, antecedentes autorizados, valoración, notas de atención, indicaciones, ejercicios, progreso, estados de citas, fin de sesión y costo final | No crea/elimina cuentas administrativas ni cambia permisos generales |
| **Paciente** | Registro personal; acceso y perfil; horarios, reserva, reprogramación/cancelación según política; citas propias, progreso e indicaciones; evaluación y comentario del servicio | Solo puede consultar sus propios datos e historial |

**Obligatorio:** implementar autorización por rol y por propiedad de recurso del lado del servidor cuando exista API. La protección de rutas del frontend es complementaria, nunca suficiente. No usar solamente los roles ADMIN/USER de la demostración previa.

## 3. Módulos y funcionalidades

| Módulo | Funciones del caso presentado | Referencias visuales originales |
| --- | --- | --- |
| Acceso, cuentas y perfiles | Login y recuperación de cuenta; registro y edición de perfiles; permisos por rol | `usuarios/`, `administracion/` |
| Inicio y dashboard | Vista ajustada al rol y sus tareas; indicadores apropiados | `dashboard/` |
| Pacientes e historia | Registro; expediente e historial clínico; contacto | `pacientes/` |
| Fisioterapeutas | Profesionales, especialidades, agenda y disponibilidad | `fisioterapeutas/` |
| Servicios y costos | Valoración inicial, sesión general, terapia especializada; costo estimado y final | `precios/` |
| Motivos y citas | Selección de motivo, profesional, fecha, hora; agenda; modificar, confirmar, cancelar | `citas/` |
| Atención clínica | Registrar consulta, valoración, progreso, tratamiento, observaciones e indicaciones | `consultas/`, `tratamientos/`, `progreso/`, `recetas/` |
| Notificaciones | Alertas y recordatorios de citas | `notificaciones/` |
| Calificaciones | Calificar servicio después de finalizar cita y comentar opcionalmente | `calificaciones/` |
| Reportes | Resúmenes administrativos, citas, pacientes, profesionales e ingresos | `reportes/` |
| Contacto prioritario | Medio de contacto rápido para consulta urgente; no prometer atención médica de emergencia desde software | `citas/cita_emergencia.html` |

Páginas fuente: módulos y precios (4–6); roles (7–11); agenda y seguimiento (12–16); pantallas sugeridas (19).

## 4. Reglas confirmadas en el documento

- Evitar dos citas para **el mismo fisioterapeuta en el mismo horario**; en la versión nueva de la aplicación verificar además **solapamientos de duración** y disponibilidad según el código original más reciente.
- Consultar disponibilidad antes de reservar; no permitir fechas pasadas; conservar el registro de cancelaciones.
- Estados de cita: **PROGRAMADA**, **CONFIRMADA**, **EN_PROCESO**, **FINALIZADA**, **CANCELADA**. Páginas 14–15.
- Motivos de consulta de ejemplo: dolor muscular, lesión deportiva, rehabilitación y problemas posturales. Página 5.
- Precios del **caso presentado**: valoración inicial **$400 MXN**, sesión general **$350 MXN**, terapia especializada **$500 MXN**; el fisioterapeuta puede ajustar el costo final tras valorar. Página 6. Tratar como valores de referencia, no como precios legales definitivos.
- Paciente puede evaluar la atención **después de finalizar** una cita. Páginas 10 y 14.
- Debe existir inicio/cierre de sesión y protección de contraseñas; registrar eventos sensibles, sin revelar datos de pacientes. Páginas 7–11.
- Recetas/indicaciones incluyen ejercicios, repeticiones, frecuencia, duración, recomendaciones y restricciones. Página 14.
- Almacenar información de evolución y seguimiento entre sesiones; permitir acceso clínico solo a usuarios autorizados.

## 5. Referencia del código anterior: no cambiar de manera silenciosa

Las plantillas de `templates_originales/` son archivos HTML de Django con tags `{% ... %}` y `{{ ... }}`; **no son componentes React y no se pueden pegar sin adaptación en JSX**. Deben conservarse como referencia de diseño, nomenclatura, flujo y contenido. Para comportamiento funcional, contrastar con el repositorio `citas-fisio` y sus tests si se aporta como fuente al orquestador.

En la última versión de código conservada, el modelo `Servicio` y la `Cita` contienen **`duracion_minutos` entre 15 y 480**; la cita guarda una duración propia para no alterar reservas antiguas cuando cambia un servicio. Esto **no aparece explícitamente en el documento presentado**, sino en la implementación posterior y sus pruebas: `precios/models.py`, `citas/models.py`, `citas/test_disponibilidad_variable.py`.

## 6. Tecnologías: reconocer diferencias antes de codificar

El **documento presentado** (págs. 16–18) plantea HTML5, CSS3 y JavaScript para presentación, **Python/Django** para backend, **PostgreSQL** para datos, **Git/GitHub**, Scrum y arquitectura cliente-servidor de tres capas.

En cambio, la **plantilla actual de 9 agentes** fija **React, Vite, Tailwind CSS, React Router, Animate.css, Montserrat e iconos de Google**, con repositorios `mock` intercambiables por API. **Son decisiones de dos fuentes diferentes; no afirmar que coinciden.**

**Hipótesis de planificación recomendada, a confirmar:** mantener el backend Django del proyecto original como referencia funcional (sin alterarlo) y construir un frontend React con los 9 agentes, usando primero mocks y adaptadores tipados; una API real Django solo después de acordar tecnología, contratos y responsable. No asumir NestJS o Prisma, porque el caso presentado no los especifica.

## 7. Formularios y reglas

Antes de Fase 1, cada formulario debe tener la tabla requerida por el Orquestador: `campo`, `etiqueta`, `control`, `obligatorio`, `mínimo`, `máximo`, `formato/regla`, `placeholder` y `ayuda visible`. Ver `docs/formularios-por-definir.md`.

No inventar límites que no aparecen en el caso o en el código. `02-arquitecto` debe recopilar las reglas y marcar vacíos. **No iniciar código si faltan campos esenciales.**

## 8. Pantallas mínimas por rol (a verificar contra templates)

- Comunes: acceso, recuperación, perfil, errores 403/404/500.
- Administrador: dashboard, usuarios/permisos, profesionales, horarios, servicios y precios, reportes, calificaciones.
- Recepcionista: dashboard, pacientes, agenda, nueva cita, confirmación, cancelación/reprogramación.
- Fisioterapeuta: dashboard, agenda propia, pacientes asignados, consulta, tratamiento, progreso y recetas.
- Paciente: dashboard, cita propia, agenda/horarios disponibles, historial, progreso, indicaciones, calificación.

Se revisarán permisos de cada página antes de implementarla; las enumeraciones describen necesidades del caso, no un mapa exhaustivo de endpoints.

## 9. Gestión por los 9 agentes

1. `01-orquestador`: inspección del PDF y templates, matriz de trazabilidad, fases, contratos y propietarios exclusivos.
2. `02-arquitecto`: infraestructura frontend, entidades, esquemas y casos de uso; decidir interfaces `mock`/`api`.
3. `03-ui`: catálogo de componentes y diseño coherente con templates.
4. `04-autenticacion`: experiencia de acceso y reglas de sesión; permisos reales sujetos a backend.
5. `05-dashboard`: paneles propios de cuatro roles.
6. `06-crud`: formularios de pacientes, profesionales, servicios, agenda y datos autorizados.
7. `07-navegacion`: rutas y menús accesibles según rol.
8. `08-qa`: pruebas con datos totalmente ficticios, sin contaminar bases clínicas.
9. `09-integrador-api`: contratos, cliente HTTP y adaptadores; no inventar endpoints que no existen.

Los nueve son **principalmente agentes frontend**. No existe un agente backend explícito: si se necesita una API real, el orquestador debe definir la responsabilidad y solicitar autorización antes de modificar Django o PostgreSQL.

## 10. Condiciones para avanzar

- [ ] Se aprobó cómo combinar templates Django existentes con React de los agentes.
- [ ] Se definieron los campos obligatorios y reglas que el PDF no fija.
- [ ] Existe matriz funcional → página/template → rol → responsable → criterio de prueba.
- [ ] El Arquitecto estableció contratos y propietarios de archivos sin traslapes.
- [ ] La API se mantiene como `mock` mientras no se confirme un contrato real.
- [ ] No se copiarán `db.sqlite3` ni `datos_demo.json` con posibles datos personales; solo fixtures ficticios controlados.
- [ ] Sin permiso explícito, no crear migraciones, no alterar ni destruir bases de datos, ni modificar repositorios previos.
