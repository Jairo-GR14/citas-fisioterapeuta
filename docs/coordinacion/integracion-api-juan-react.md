# Fisio-Citas · Integración inicial React ↔ API de Juan

## Alcance real

Esta actualización conecta **únicamente autenticación y sesión** React–Django: obtener CSRF, iniciar sesión, consultar `/auth/me/` y cerrar sesión mediante HTTP. Utiliza las cookies de Django, sin `localStorage` ni contraseñas de prueba en el modo real. **No conecta los CRUD de pacientes, fisioterapeutas, servicios, agenda, citas o expediente clínico**: estas pantallas se muestran como pendientes en modo API para no presentar registros simulados como registros reales.

El modo original `mock` sigue disponible y sin alteraciones en la lógica de los otros módulos.

## Requisitos

- Tu rama de Jairo ya incluye el `cherry-pick` del commit de Juan (`e804eb9`) y `python manage.py test usuarios.test_api` pasó (7/7).
- Ejecutar el parche en la raíz `jgr-app`, nunca dentro de `frontend`.
- Conservar los archivos de la API de Juan y la carpeta `frontend/src` existentes.
- No usar cuentas ni expedientes de pacientes reales para probar.

## 1. Copia de seguridad y aplicación

```powershell
cd C:\Users\cosca\OneDrive\Documents\jgr-app
Compress-Archive -Path .\frontend\src,.\frontend\vite.config.js -DestinationPath .\respaldo_antes_auth_api.zip -Force
Expand-Archive -Path "$env:USERPROFILE\Downloads\FisioCitas_Integracion_React_Django_Juan.zip" -DestinationPath . -Force
```

El ZIP sobrescribe exclusivamente los archivos incluidos en él. No modifica `config/`, `usuarios/`, migraciones, bases de datos ni GitHub.

## 2. Pruebas

```powershell
cd frontend
node --test
npm run build
```

Esperamos preservar las 137 pruebas previas y aprobar 8 pruebas nuevas del adaptador de sesión. La compilación debe completarse sin errores, aunque puede mostrar advertencias previas de Vite.

## 3. Modo API real

**Terminal 1** — desde la raíz de `jgr-app`:

```powershell
python manage.py runserver 127.0.0.1:8000
```

**Terminal 2** — dentro de `jgr-app/frontend`, deteniendo primero cualquier Vite anterior con Ctrl+C:

```powershell
$env:VITE_AUTH_MODE = 'api'
npm run dev
```

Abrir `http://localhost:5173/login` o `http://127.0.0.1:5173/login` (usar siempre el mismo para esa prueba). Las cuatro cuentas `*.demo` son **solo del modo mock**, no funcionarán con Django. Para probar usa una cuenta local de Django creada por ti. Si no hay cuentas, en otra terminal puedes ejecutar `python manage.py createsuperuser`, usando contraseña segura y datos ficticios. No compartas contraseñas en capturas.

### Comprobaciones del navegador

1. Sin sesión: abrir la página de React y comprobar que aparece el formulario de **acceso Django real**, sin cuentas demo.
2. Login: acceder con usuario válido de Django y verificar la redirección al panel según rol. La pantalla indicará que la autenticación es real y que la gestión de datos permanece pendiente de API.
3. Recargar la página: comprobar que conserva la sesión por cookie Django (`GET /api/v1/auth/me/`).
4. Cerrar sesión desde React y recargar: comprobar que vuelve a `/login` y que `/api/v1/auth/me/` devuelve HTTP 401.
5. Contraseña incorrecta: debe rechazarla, sin crear sesión.
6. Verificar en Herramientas de desarrollador > Red que las peticiones van a `/api/v1/auth/...` en el origen 5173 y Vite las dirige a Django 8000. No publicar cookies ni token CSRF en capturas.

## 4. Volver al modo demo

Detener Vite con Ctrl+C y en la terminal `frontend` ejecutar:

```powershell
$env:VITE_AUTH_MODE = 'mock'
npm run dev
```

El modo mock conserva los cuatro usuarios de demostración y la lógica ficticia del proyecto. **No mezclar cuentas reales con datos demo.**

## 5. Solución de problemas

- `Found another Vite dev process ...`: detener el Vite anterior (no lanzar un segundo servidor con bloqueo omitido).
- Error 502 o conexión fallida: comprobar que Django siga ejecutándose en `127.0.0.1:8000`.
- Error HTML donde debería llegar JSON: comprobar `frontend/vite.config.js`, la URL `/api/v1/` y el backend.
- Error 403 CSRF: acceder a React desde `localhost:5173` o `127.0.0.1:5173` (no usar un host remoto), verificar proxy con `changeOrigin: false` y compartir los mensajes de Django sin contraseñas/tokens. No desactivar CSRF.
- Login exitoso pero aparecen módulos pendientes: es **correcto**, únicamente la identidad es real todavía.

## 6. Contrato y próximas entregas

Referirse a `docs/contratos/CONTRATO_API_JUAN_AUTH_USUARIOS.md` de la rama de Jairo. El siguiente trabajo consiste en conectar **usuarios administrativos** a la API de Juan y, por separado, CRUD/citas/clínica al backend de Salazar y Kevin; no declarar integración completa antes de probar los flujos y la persistencia de PostgreSQL.

**Nota:** esta entrega se preparó a partir del código compartido anteriormente. Las 8 pruebas de adaptador pasan en este entorno, pero aquí no se pudo realizar `npm run build` porque no hay dependencias React/Vite instaladas. Ejecutar las pruebas completas localmente antes de hacer commit o push.
