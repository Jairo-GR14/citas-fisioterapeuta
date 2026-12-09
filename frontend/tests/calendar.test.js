import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarRange, moveCalendarDate, validCalendarRange, calendarRowsInRange } from '../src/domain/calendar.js';
import { createSalazarRepository } from '../src/infrastructure/api/salazar-repository.js';
import { calendarRow } from '../src/features/appointments/presentation.js';

test('month includes full Monday-Sunday weeks and exclusive API end', () => {
  const r = calendarRange('2026-12-09', 'month');
  assert.equal(r.start, '2026-11-30'); assert.equal(r.end, '2027-01-04');
  assert.equal(r.days.length, 35); assert.equal(r.days.at(-1), '2027-01-03');
  assert.equal(calendarRange('2026-08-01', 'month').days.length, 42);
  assert.equal(calendarRange('2021-02-01', 'month').days.length, 28);
});
test('week, list and day maintain civil dates across year boundary', () => {
  const week = calendarRange('2027-01-01', 'week');
  assert.deepEqual(calendarRange('2027-01-01', 'list'), week);
  assert.equal(week.start, '2026-12-28'); assert.equal(week.end, '2027-01-04');
  assert.deepEqual(calendarRange('2026-12-31', 'day'), {start:'2026-12-31',end:'2027-01-01',days:['2026-12-31']});
});
test('calendar navigation handles leap years and month-end clamping', () => {
  assert.equal(moveCalendarDate('2024-01-31','month',1),'2024-02-29');
  assert.equal(moveCalendarDate('2026-03-31','month',-1),'2026-02-28');
  assert.equal(moveCalendarDate('2026-12-31','week',1),'2027-01-07');
  assert.equal(moveCalendarDate('2026-12-31','day',1),'2027-01-01');
});
test('invalid dates and excessive intervals fail closed', () => {
  assert.equal(calendarRange('2026-02-30','month'), null);
  assert.equal(calendarRange('','week'), null);
  assert.equal(calendarRange('9999-12-31','day'), null);
  assert.equal(validCalendarRange('2026-01-01','2026-03-04'),true);
  assert.equal(validCalendarRange('2026-01-01','2026-03-05'),false);
  assert.equal(validCalendarRange('2026-01-02','2026-01-01'),false);
});
test('calendar repository sends exact range and preserves daily contract', async () => {
  const requests=[];
  const repo=createSalazarRepository({request:async path=>{requests.push(path);return {items:[]};}});
  await repo.listCalendar({start:'2026-11-30',end:'2027-01-04'});
  await repo.listCalendar({fecha:'2026-12-31'});
  assert.deepEqual(requests,['/citas/calendario/?start=2026-11-30&end=2027-01-04','/citas/calendario/?start=2026-12-31&end=2027-01-01']);
  assert.throws(()=>repo.listCalendar({start:'2026-01-01',end:'2026-04-01'}),e=>e.code==='VALIDATION_ERROR');
  assert.equal(requests.length,2);
});
test('rows preserve clinic hours and exclude dates outside the visible period', () => {
  const row=calendarRow({id:'1',start:'2026-12-31T23:30',end:'2027-01-01T00:30',extendedProps:{estado:'En proceso',paciente:'P',fisioterapeuta:'F',servicio:'S'}});
  assert.equal(row.time,'23:30');assert.equal(row.status,'EN_PROCESO');assert.equal(row.endLabel,'2027-01-01 00:30');
  const result=calendarRowsInRange([row,{...row,id:'2',time:'08:00'},{...row,id:'3',date:'2027-01-01'}],'2026-12-31','2027-01-01');
  assert.deepEqual(result.map(r=>r.id),['2','1']);
});
