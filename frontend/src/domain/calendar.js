// Civil dates: use UTC only for date arithmetic, never to reinterpret clinic hours.
export const CALENDAR_VIEWS = Object.freeze(['month', 'week', 'day', 'list']);
export function validCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}
const asDate = (value) => new Date(`${value}T00:00:00Z`);
const iso = (date) => date.toISOString().slice(0, 10);
export function addCalendarDays(value, count) {
  if (!validCalendarDate(value) || !Number.isInteger(count)) return null;
  const date = asDate(value);
  date.setUTCDate(date.getUTCDate() + count);
  if (!Number.isFinite(date.valueOf())) return null;
  const result = iso(date);
  return validCalendarDate(result) ? result : null;
}
export function validCalendarRange(start, end) {
  if (!validCalendarDate(start) || !validCalendarDate(end)) return false;
  const days = (asDate(end) - asDate(start)) / 86400000;
  return days > 0 && days <= 62;
}
export function calendarRange(date, view) {
  if (!validCalendarDate(date) || !CALENDAR_VIEWS.includes(view)) return null;
  let start = date, end;
  if (view === 'month') {
    const first = `${date.slice(0, 7)}-01`;
    const offset = (asDate(first).getUTCDay() + 6) % 7;
    start = addCalendarDays(first, -offset);
    const next = asDate(first);
    next.setUTCMonth(next.getUTCMonth() + 1);
    const last = addCalendarDays(iso(next), -1);
    if (!last) return null;
    end = addCalendarDays(last, 7 - ((asDate(last).getUTCDay() + 6) % 7));
  } else if (view === 'week' || view === 'list') {
    start = addCalendarDays(date, -((asDate(date).getUTCDay() + 6) % 7));
    end = addCalendarDays(start, 7);
  } else end = addCalendarDays(date, 1);
  if (!validCalendarRange(start, end)) return null;
  const days = [];
  for (let current = start; current < end; current = addCalendarDays(current, 1)) days.push(current);
  return { start, end, days };
}
export function moveCalendarDate(date, view, direction) {
  if (!validCalendarDate(date) || !CALENDAR_VIEWS.includes(view) || ![-1, 1].includes(direction)) return null;
  if (view !== 'month') return addCalendarDays(date, direction * (view === 'day' ? 1 : 7));
  const target = asDate(`${date.slice(0, 7)}-01`);
  target.setUTCMonth(target.getUTCMonth() + direction);
  const first = iso(target);
  if (!validCalendarDate(first)) return null;
  const next = asDate(first); next.setUTCMonth(next.getUTCMonth() + 1); next.setUTCDate(0);
  return `${first.slice(0, 7)}-${String(Math.min(Number(date.slice(8)), next.getUTCDate())).padStart(2, '0')}`;
}
export function calendarRowsInRange(items, start, end) {
  return items.filter(row => validCalendarDate(row.date) && row.date >= start && row.date < end)
    .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`) || String(a.id).localeCompare(String(b.id)));
}
