# Entrega UI — fase funcional mock

Fecha: 2026-12-04. Propietario: 03 UI.

## Alcance y fuentes

Leídos íntegros AGENTS.md, perfil 03, brief, contrato funcional y plan de fase. PDF real `Actividad_03_Presentada.pdf` leído; relevantes pp.4 y 7–11 (acceso y permisos). Referencias UI leídas: login original y dashboard paciente (campos, tarjetas, agenda y vacío). Ningún dato personal del documento se copia.

Estilo teal/stone, Montserrat y Tailwind conservado conforme autorización. Skill `ui-ux-pro-max` no disponible, no usada. Sin dependencias nuevas, API, Django, BD, templates, App, main ni DI.

## Contratos

Consumidos: `docs/coordinacion/contrato-fase-funcional.md`, `plan-fase-funcional.md` y tabla LOGIN.

Publicado **antes de implementación**: `docs/contratos/ui/fase-funcional.md`.

## Archivos y comportamiento

- `frontend/src/shared/ui/FormField.jsx`: contrato exacto de props solicitado. Input controlado, evento onChange/onBlur directo, ref al input, useId, etiqueta asociada, ayuda/error referenciados, aria-invalid, required/maxLength/autocomplete recibidos del consumidor. Sin trim ni validación de dominio.
- `frontend/src/shared/ui/PageState.jsx`: loading/empty/error/forbidden con títulos/descripciones personalizables y acción ReactNode; defaults aptos para pantalla funcional, separados del catálogo técnico. Región viva cortés; acción fuera de región.
- `frontend/src/shared/ui/index.js`: dos nuevos exports; todos los anteriores intactos.
- `frontend/src/styles.css`: clases exclusivas ui-field* y ui-page-state*, superficies y tonos aprobados, control 48px, texto de input 16px, foco visible, indicador de carga, ancho fluido y wrapping de textos. Respeta reduced-motion global existente. No CSS de features ajenas.

## Comprobaciones efectivamente ejecutadas

1. `git diff --check -- frontend/src/shared/ui frontend/src/styles.css docs/contratos/ui/fase-funcional.md`: exit 0, sin salida.
2. Desde frontend, script Node ESM por stdin con dependencias ya instaladas: `createServer` de Vite en middlewareMode + `ssrLoadModule` de ambos componentes + `renderToStaticMarkup` + `node:assert/strict`: **PASS**, exit 0.
   - Dos FormField con igual name tienen ids diferentes y labels asociados.
   - aria-describedby contiene ayuda y error con ids correspondientes.
   - aria-invalid=true en error; maxlength=150 y autocomplete=username conservados.
   - Password disabled sin ayuda/error: type=password, disabled nativo, aria-invalid=false y aria-describedby ausente.
   - Cuatro variantes PageState: role=status y contenido/acción personalizados presentes; sin texto de ejemplo del catálogo.

Reproducción del arnés: ejecutar desde frontend un script `node --input-type=module` que importe `React`, `renderToStaticMarkup` de react-dom/server, `assert` y `createServer` de vite; crear servidor `{server:{middlewareMode:true},appType:'custom'}`, cargar `/src/shared/ui/FormField.jsx` y `/src/shared/ui/PageState.jsx`, renderizar los casos anteriores y cerrar servidor en finally. No crea archivos ni stubs.

Versión reproducible en PowerShell (desde frontend):

```powershell
@'
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup as render } from 'react-dom/server';
import { createServer } from 'vite';
const server = await createServer({server:{middlewareMode:true},appType:'custom'});
try {
  const {FormField} = await server.ssrLoadModule('/src/shared/ui/FormField.jsx');
  const {PageState} = await server.ssrLoadModule('/src/shared/ui/PageState.jsx');
  const props = {name:'username',label:'Usuario',value:'demo',onChange:()=>{},required:true,maxLength:150,autoComplete:'username',helperText:'Ayuda',error:'Error'};
  const html = render(React.createElement('div',null,...[1,2].map(()=>React.createElement(FormField,props))));
  const ids = [...html.matchAll(/<input[^>]* id="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,2); assert.notEqual(ids[0],ids[1]);
  for (const id of ids) {
    assert.ok(html.includes(`for="${id}"`));
    assert.ok(html.includes(`aria-describedby="${id}-help ${id}-error"`));
  }
  for (const attr of ['aria-invalid="true"','maxLength="150"','autoComplete="username"']) assert.ok(html.includes(attr));
  const clean = render(React.createElement(FormField,{name:'password',label:'Clave',type:'password',value:'',onChange:()=>{},disabled:true}));
  for (const attr of ['type="password"','disabled=""','aria-invalid="false"']) assert.ok(clean.includes(attr));
  assert.ok(!clean.includes('aria-describedby'));
  for (const kind of ['loading','empty','error','forbidden']) {
    const state = render(React.createElement(PageState,{kind,title:'Título propio',description:'Descripción propia',action:React.createElement('button',null,'Volver')}));
    for (const text of ['role="status"','Título propio','Descripción propia','Volver']) assert.ok(state.includes(text));
    assert.ok(!state.includes('ejemplo'));
  }
  console.log('PASS UI SSR');
} finally { await server.close(); }
'@ | node --input-type=module
```

## Limitaciones y pendientes

- No se ejecutó build integrado: en el momento de verificar, App seguía mostrando solo SharedComponentsPreview y los agentes de features/navegación trabajaban en paralelo. No se certifica integración por compilar el catálogo viejo.
- SSR comprueba marcado, no interacción DOM. onChange conserva el handler recibido por inspección del código; queda a QA comprobar escritura, blur, foco vía inputRef y estabilidad de id tras rerender en navegador.
- Pendientes QA: teclado real, lector de pantalla/anuncios, contraste medido, visual móvil/escritorio, zoom, fuente externa y reduced-motion en navegador. Las reglas CSS implementadas no constituyen evidencia de prueba visual.
- Orquestación/QA debe ejecutar build y flujos completos una vez integrados Auth, Dashboard y Navegación. No se certifica seguridad real mediante estos componentes.
