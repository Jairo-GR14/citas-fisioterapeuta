import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

// Compile JSX through the existing Vite installation; no DOM/testing dependency.
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
const { FormField } = await server.ssrLoadModule('/src/shared/ui/FormField.jsx');
after(() => server.close());
const render = (props) => renderToStaticMarkup(React.createElement(FormField, {
  name: 'example', label: 'Etiqueta', onChange() {}, ...props,
}));

function assertAssociation(html, tag) {
  const id = html.match(new RegExp(`<${tag}[^>]* id="([^"]+)"`))?.[1];
  assert.ok(id, html);
  assert.ok(html.includes(`for="${id}"`), html);
  const described = html.match(/aria-describedby="([^"]+)"/)?.[1].split(' ');
  assert.equal(described.length, 2);
  for (const reference of described) assert.ok(html.includes(`id="${reference}"`));
  assert.match(html, /aria-invalid="true"/);
}

test('default input remains compatible: name/type/value/required/maxLength/autocomplete', () => {
  const html = render({ value: 'sin normalizar ', type: 'email', required: true,
    maxLength: 254, autoComplete: 'email', placeholder: 'Correo', helperText: 'Ayuda', error: 'Error' });
  assert.match(html, /<input/);
  for (const attribute of ['name="example"', 'type="email"', 'value="sin normalizar "',
    'required=""', 'maxLength="254"', 'autoComplete="email"', 'placeholder="Correo"']) {
    assert.ok(html.includes(attribute), html);
  }
  assert.match(html, /\(obligatorio\)/);
  assertAssociation(html, 'input');
});

test('textarea uses escaped value, default four rows and excludes input constraints/type', () => {
  const html = render({ control: 'textarea', value: '<texto>', type: 'number',
    min: 1, max: 99, step: 1, helperText: 'Ayuda', error: 'Error' });
  assert.match(html, /<textarea[^>]*rows="4"[^>]*>&lt;texto&gt;<\/textarea>/);
  assert.doesNotMatch(html, /<input| type=| min=| max=| step=| value=/);
  assertAssociation(html, 'textarea');
  assert.match(render({ control: 'textarea', value: '', rows: 7, maxLength: 150,
    readOnly: true, disabled: true, inputMode: 'text' }),
  /<textarea[^>]*readOnly=""[^>]*maxLength="150"[^>]*inputMode="text"[^>]*rows="7"/);
});

test('checkbox uses checked, associated label/help/error and no text value', () => {
  const html = render({ control: 'checkbox', checked: true, value: 'not a value',
    required: true, helperText: 'Ayuda', error: 'Error', maxLength: 3 });
  assert.match(html, /type="checkbox"/);
  assert.match(html, /checked=""/);
  assert.doesNotMatch(html, /value=|maxLength=/);
  assertAssociation(html, 'input');
  const unchecked = render({ control: 'checkbox', checked: false, disabled: true });
  assert.doesNotMatch(unchecked, /checked=""/);
  assert.match(unchecked, /disabled=""/);
});

test('numeric/date attributes pass through without parsing exact monetary strings', () => {
  const html = render({ type: 'number', value: '999999.99', min: '0.01',
    max: '999999.99', step: '0.01', inputMode: 'decimal', readOnly: true });
  for (const attribute of ['value="999999.99"', 'min="0.01"', 'max="999999.99"',
    'step="0.01"', 'inputMode="decimal"', 'readOnly=""']) assert.ok(html.includes(attribute), html);
  assert.match(render({ type: 'date', value: '', max: '2026-12-04' }), /max="2026-12-04"/);
});

test('empty helpers omit aria-describedby and unique IDs associate independent fields', () => {
  assert.doesNotMatch(render({ value: '' }), /aria-describedby=/);
  const html = renderToStaticMarkup(React.createElement('form', null,
    React.createElement(FormField, { name: 'one', label: 'Uno', value: '', onChange() {} }),
    React.createElement(FormField, { name: 'two', label: 'Dos', control: 'textarea', value: '', onChange() {} })));
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(ids.length, 2);
  assert.equal(new Set(ids).size, 2);
  ids.forEach((id) => assert.ok(html.includes(`for="${id}"`)));
});
