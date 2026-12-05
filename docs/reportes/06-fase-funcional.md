# 06-crud — entrega documental de fase funcional

Fecha: 2026-12-04. Responsable exclusivo: 06-crud.

## Alcance y cambios

La etapa funcional solicitada contempla login mock de cuatro roles, dashboards, sidebar y guards de sus propietarios. **No incluye CRUD completo ni formularios de negocio.**

Archivos propios de esta entrega:

- `docs/contratos/crud/plan-modulos.md`: matriz de las 81 referencias, módulos/roles/propiedad/campos/dependencias y criterios futuros; tablas detalladas de pacientes y servicios; hechos separados de propuestas UX y vacíos.
- `docs/reportes/06-fase-funcional.md`: este reporte. Se utiliza el nombre asignado por el Orquestador, no el genérico del perfil.

No se crearon componentes, formularios, repositorios ni endpoints. No se instalaron dependencias ni se ejecutaron Django, migraciones, BD o pruebas funcionales. No se leyeron `.env`, bases o fixtures privados. No se modificaron templates, backend, contratos del Arquitecto ni `docs/formularios-por-definir.md`. No se cambió teal/stone.

## Fuentes consumidas y contratos publicados

Lectura completa de instrucciones, perfil 06, brief, PDF presente de 23 páginas y tres auditorías existentes (arquitectura, navegación e integración API). Inventario de las 81 referencias originales mediante lectura de sus contenidos para extracción estática de campos/enlaces; lectura contextual de registro de paciente/servicio. Inspección AST de forms/views y auxiliares de horarios, sin importar Django. Lectura completa de forms/models/views de pacientes y precios para tablas detalladas. También se consumieron inventario de templates, pendientes de formularios y contrato frontend de etapa técnica anterior.

**No se recuperaron auditorías históricas ausentes.** Las auditorías leídas ya existían en `docs/reportes/`; su evidencia histórica de 483 tests no es una ejecución actual.

Contrato publicado: **plan candidato documental**, no interfaz de componentes, contrato API o esquema aprobado. No se consumió ningún repositorio/caso de uso CRUD implementado ni se añadieron exports funcionales para Navegación.

## Hallazgos importantes para coordinación

1. Paciente administrativo crea cuenta + perfil PACIENTE + paciente; edición no incluye credenciales ni rol. R no gestiona antecedentes. Código permite clínica a A, pero la política expresa sigue pendiente.
2. «Eliminar paciente» es **desactivación** con conservación de historial y bloqueo por citas pendientes/en proceso; no proponer borrado físico.
3. `ServicioForm` permite duración vacía: alta usa 60 y edición conserva valor previo. El inventario preliminar ajeno la marca obligatoria; se documentó discrepancia sin editarlo ni resolverla unilateralmente.
4. Precio base mínimo 0.01 no debe confundirse con costo final de consulta, donde cero es válido. Duración del servicio no reescribe citas antiguas.
5. Cuatro plantillas administrativas son referencia visual sin operación conectada demostrada; no afirmar alta general/permisos granulares operativos.
6. Horarios y permisos R sobre profesionales, acceso clínico A, límites no declarados y mecanismo de cuenta inicial requieren aprobación. Los dos JSON auxiliares de citas no equivalen a API CRUD completa.

## Verificaciones efectivamente realizadas

- Herramientas de lectura: instrucciones/brief/PDF/auditorías/documentos y archivos fuente indicados en el plan.
- Script Python estándar con `Path.rglob`, `read_text` y expresiones regulares: **81 HTML**, inventario de líneas/campos/enlaces; sin renderizado ni ejecución de templates.
- Script Python `ast.parse`: extracción de clases/campos de formularios, funciones/decoradores/entradas `request.POST` y `request.GET`, templates renderizados; se procesaron administración, usuarios, profesionales, citas, consulta, tratamiento, progreso, recetas, calificaciones, notificaciones y reportes.
- La primera extracción AST terminó con `UnicodeEncodeError` al imprimir estrellas de calificación en consola cp1252; se repitió el tramo restante con `PYTHONIOENCODING=utf-8` correctamente. Es una incidencia de salida del inventario, no fallo funcional de Django.
- Lectura de `AUTH_PASSWORD_VALIDATORS` desde código de settings, sin evaluar configuración ni entorno privado; no se impuso complejidad de contraseñas nueva.
- Reproducción y conteos por familia documentados en §7 del plan.
- Verificación final por script: 20 filas de matriz, suma de coberturas **81**, coincidente con 81 HTML y sus 17 familias. Es control documental, no prueba de ejecución.

**No ejecutado:** build, tests frontend/Django, navegador, responsive/accesibilidad dinámica, peticiones HTTP, envío de correo, permisos en ejecución, regresión clínica o concurrencia. Los criterios del plan son casos futuros, no pruebas aprobadas.

## Pendientes y traspaso

- Usuario/Orquestador: aprobar si servicios y datos generales de pacientes son el siguiente alcance y qué operaciones concretas incluye.
- Arquitectura: resolver discrepancias con negocio y publicar esquemas únicos, casos de uso y DTOs minimizados; este documento no modifica sus contratos.
- Autenticación/backend: reglas definitivas de credenciales iniciales, rol/propiedad y política clínica.
- Navegación: los módulos de esta matriz están pendientes, no se entrega página CRUD funcional ni enlace de escritura operativo en esta fase.
- Integrador/backend: API real solo tras tecnología, responsable y contrato confirmado; no diseñar endpoints desde nombres de templates.
- QA: ejecutar escenarios reproducibles después de implementación autorizada, con datos ficticios aislados.

**Resultado:** documentación entregada; **cero módulos CRUD implementados**, todos explícitamente pendientes. Sin aprobación de negocio/formularios no se inicia desarrollo CRUD.
