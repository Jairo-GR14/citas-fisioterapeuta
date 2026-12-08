import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validatePassword, normalizePassword } from '../src/domain/password-policy.js';
import common from '../src/domain/data/common-passwords.js';
import unicode from '../src/domain/data/python-unicode.js';

test('public common corpus complete: 19640 unique normalized distributed entries', () => {
  assert.equal(common.length, 19640);
  assert.equal(new Set(common).size, common.length);
  for (const password of common) assert.ok(validatePassword(password).some((e) => e.code === 'password_too_common'));
});

test('four validator order/defaults and Unicode codepoint length / digits', () => {
  assert.deepEqual(validatePassword('1234567', { username: '1234567' }).map((e) => e.code),
    ['password_too_similar', 'password_too_short', 'password_too_common', 'password_entirely_numeric']);
  assert.ok(validatePassword('²²²²²²²²').some((e) => e.code === 'password_entirely_numeric'));
  assert.ok(!validatePassword('😀'.repeat(7)).every((e) => e.code !== 'password_too_short'));
  assert.equal(normalizePassword('\u001c password \u0085'), 'password');
  assert.equal(normalizePassword('\ufeffpassword\ufeff'), '\ufeffpassword\ufeff', 'Python strip does not strip BOM');
});

test('stdlib Python reference: full corpus + Unicode and deterministic similarity vectors', () => {
  const vectors = common.map((password) => ({ password }));
  for (const [a, b] of unicode.digit) {
    for (const cp of new Set([a, b])) vectors.push({ password: String.fromCodePoint(cp).repeat(8) });
  }
  for (const password of ['abcdefgh', 'abcedfgh', 'aaaaaaa', 'aaaaaaaa', '😀'.repeat(8),
    'İSTANBUL123', 'ΟΣΟΣ12ab', '\u001c12345678\u0085', '\ufeff12345678\ufeff', 'ǅabc１２٣²',
    'test@example.invalid', 'Łódź_東京7', '1234567890'.repeat(500)]) {
    vectors.push({ password, user: { username: 'abcdefgh', first_name: 'İstanbul', last_name: 'Łódź', email: 'test@example.invalid' } });
  }
  let seed = 123;
  const rand = (n) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % n; };
  const alphabet = Array.from('abcaA124.@_-Ł東京é²😀İΣ ');
  for (let i = 0; i < 2500; i++) {
    const text = () => Array.from({ length: rand(30) }, () => alphabet[rand(alphabet.length)]).join('');
    vectors.push({ password: text(), user: { username: text(), first_name: text(), last_name: text(), email: text() } });
  }
  const reference = spawnSync('python', [fileURLToPath(new URL('./password-reference.py', import.meta.url))],
    { input: JSON.stringify(vectors), encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  assert.equal(reference.status, 0, reference.stderr);
  const expected = JSON.parse(reference.stdout);
  vectors.forEach((v, i) => {
    assert.deepEqual(validatePassword(v.password, v.user).map((e) => e.code), expected[i].codes, `vector ${i}`);
    assert.equal(normalizePassword(v.password), expected[i].strip, `strip ${i}`);
  });
  console.log(`Password differential reference: ${vectors.length} vectors, Python Unicode ${unicode.unicodeVersion}`);
});
