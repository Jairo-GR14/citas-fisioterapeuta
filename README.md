# JGR APP — Fisio-Citas (paquete ejecutable con 9 agentes OpenCode)

Proyecto basado en el código Django del sistema anterior de citas para fisioterapia, sus 81 plantillas HTML y el caso de estudio presentado. La configuración de 9 agentes se conserva para trabajar con OpenCode en una futura evolución React.

## Ejecutar en Windows

1. Extrae el ZIP en una ruta propia, por ejemplo `Documentos\jgr-app`. **No lo mezcles con otra carpeta jgr-app que contenga trabajos importantes**.
2. Necesitas **Python 3** disponible con el comando `py -3` o `python`, y conexión a Internet la primera vez para instalar Django y psycopg.
3. Haz **doble clic en `01_EJECUTAR_FISIO_CITAS.cmd`**. El script crea `.venv`, instala dependencias, configura `.env`, inicializa la BD, aplica migraciones, crea un administrador de demostración y abre el navegador.
4. Accede a **http://127.0.0.1:8000/usuarios/login/**. Usuario: `admin`. La contraseña aleatoria se guarda en **`.local\credenciales_admin.txt`** (no publicarla).
5. Mantén la ventana del servidor abierta; Ctrl+C la detiene.

**Base de datos:** si Docker Desktop YA está funcionando antes del primer inicio, crea una base PostgreSQL exclusiva en `127.0.0.1:55434`, con contenedor `jgr-fisio-postgres`, sin tocar otras bases. Si Docker no está iniciado, el primer inicio fija SQLite local para que se pueda ejecutar; la decisión queda registrada en `.env` y **no cambia sola**. PostgreSQL es el objetivo del documento presentado; SQLite es la opción local de emergencia. Para migrar de SQLite a PostgreSQL hay que planear la migración y respaldo (no basta con cambiar la variable).

## Tus agentes OpenCode

- Ejecuta `02_ABRIR_OPENCODE.cmd`; se carga `01-orquestador` y quedan los otros ocho disponibles como subagentes.
- Instrucciones completas: `agents/frontend/01-orquestador.md` a `09-integrador-api.md`.
- Perfiles que OpenCode reconoce: `.opencode/agents/`.
- `AGENTS.md`: reglas de coordinación y protección de archivos.
- `docs/brief.md`: requisitos de Fisio-Citas.
- `docs/referencias/Actividad_03_Presentada.pdf`: documento presentado.
- `docs/referencias/templates_originales/`: 81 templates comparables.

**Prompt recomendado para el 01-orquestador:**
> Lee `AGENTS.md`, `docs/brief.md`, `docs/formularios-por-definir.md`, `docs/referencias/Actividad_03_Presentada.pdf` y los templates de referencia. Primero compara la app Django operativa con el documento, presenta la matriz de trazabilidad, contratos y plan para la migración React/Vite. No modifiques el código ni las bases de datos sin autorización. Mantén los nueve agentes y los cuatro roles.

## Pruebas

Ejecuta `03_EJECUTAR_PRUEBAS.cmd`. Usa la base SQLite **de prueba independiente**, sin tocar la base en uso del servidor. Las pruebas del proyecto pueden tardar más y no necesariamente cubren el stack futuro React.

## Arquitectura de este paquete

El sistema que arranca es **Django con plantillas HTML**. Es fiel al código original y contiene módulos de usuarios, administración, pacientes, fisioterapeutas, citas, consultas, tratamientos, progreso, recetas, precios, notificaciones, calificaciones y reportes.

**No hay frontend React generado ni API REST migrada.** La futura migración deberá decidir y aprobar contratos API, adaptar los templates a componentes React y preparar QA específico antes de anunciarla como terminada. Se excluyeron los datos privados, entornos y claves originales; las credenciales locales son nuevas.

## Problemas frecuentes

- `'py' o 'python' no se reconoce`: instala Python 3, marcando “Add Python to PATH”.
- Error `pip`: necesitas Internet en primera ejecución.
- Error Docker: inicia Docker Desktop si tu `.env` seleccionó PostgreSQL.
- Puerto 8000 ocupado: cierra el servidor anterior o cambia el puerto en `scripts/iniciar.py` (y URL del navegador).
- Se ve sin estilos: los HTML originales usan Tailwind CDN; necesitas acceso a Internet para cargar estilos externos.
- Contraseña del admin: leer `.local\credenciales_admin.txt`; no copies ese archivo a Git.
