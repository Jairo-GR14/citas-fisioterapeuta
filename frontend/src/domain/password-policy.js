import words from './data/common-passwords.js';
import unicode from './data/python-unicode.js';

const common = new Set(words);
const chars = (s) => Array.from(s);
const inRanges = (c, ranges) => {
  const cp = c.codePointAt(0);
  let low = 0; let high = ranges.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (cp < ranges[mid][0]) high = mid - 1;
    else if (cp > ranges[mid][1]) low = mid + 1;
    else return true;
  }
  return false;
};
export const pythonLength = (value) => chars(value).length;
export function pythonStrip(value) {
  const c = chars(value);
  let a = 0; let b = c.length;
  while (a < b && inRanges(c[a], unicode.space)) a++;
  while (b > a && inRanges(c[b - 1], unicode.space)) b--;
  return c.slice(a, b).join('');
}
export const isPythonWord = (c) => inRanges(c, unicode.word);
export const isPythonDigit = (c) => inRanges(c, unicode.digit);
export const normalizePassword = pythonStrip;
function quickRatio(a, b) {
  const counts = new Map();
  for (const c of b) counts.set(c, (counts.get(c) ?? 0) + 1);
  let matches = 0;
  for (const c of a) {
    const n = counts.get(c) ?? 0;
    if (n > 0) { matches++; counts.set(c, n - 1); }
  }
  return a.length + b.length ? 2 * matches / (a.length + b.length) : 1;
}
function parts(value) {
  const result = []; let current = '';
  for (const c of value) {
    if (isPythonWord(c)) current += c;
    else { result.push(current); current = ''; }
  }
  result.push(current, value);
  return result;
}
// Input is the already-cleaned form password; matching Django validate_password.
export function validatePassword(password, user = {}) {
  const errors = [];
  const p = chars(password.toLowerCase());
  for (const attribute of ['username', 'first_name', 'last_name', 'email']) {
    const value = user[attribute];
    if (typeof value !== 'string' || !value) continue;
    const similar = parts(value.toLowerCase()).some((part) => {
      const v = chars(part);
      if (p.length >= 10 * v.length && v.length < 0.7 / 2 * p.length) return false;
      return quickRatio(p, v) >= 0.7;
    });
    if (similar) {
      errors.push({ code: 'password_too_similar', message: 'La contraseña es demasiado similar a tus datos personales.' });
      break;
    }
  }
  if (pythonLength(password) < 8) errors.push({ code: 'password_too_short', message: 'La contraseña debe tener al menos 8 caracteres.' });
  if (common.has(pythonStrip(password.toLowerCase()))) errors.push({ code: 'password_too_common', message: 'Esta contraseña es demasiado común.' });
  if (password && chars(password).every(isPythonDigit)) errors.push({ code: 'password_entirely_numeric', message: 'La contraseña no puede ser completamente numérica.' });
  return errors;
}
