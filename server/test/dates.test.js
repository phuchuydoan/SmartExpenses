import { test } from 'node:test';
import assert from 'node:assert/strict';
import { todayIn, addDays, addMonths, daysInMonth, monthRange, weekStart, nextOccurrence, anchorDayOf, isIsoDate } from '../src/lib/dates.js';

test('todayIn uses the user timezone, not the server clock', () => {
  const instant = new Date('2026-11-10T02:30:00Z');
  assert.equal(todayIn('America/New_York', instant), '2026-11-09');
  assert.equal(todayIn('Asia/Ho_Chi_Minh', instant), '2026-11-10');
  assert.equal(todayIn('Not/AZone', instant), '2026-11-10'); // falls back to UTC
});

test('month helpers', () => {
  assert.equal(daysInMonth('2028-02'), 29);
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.deepEqual(monthRange('2026-12'), { start: '2026-12-01', end: '2027-01-01' });
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(weekStart('2026-11-09'), '2026-11-09'); // a Monday
  assert.equal(weekStart('2026-11-15'), '2026-11-09'); // Sunday belongs to the same week
});

test('nextOccurrence keeps month-end bills on a valid day', () => {
  assert.equal(nextOccurrence('2026-01-31', 'monthly'), '2026-02-28');
  assert.equal(nextOccurrence('2026-11-09', 'weekly'), '2026-11-16');
  assert.equal(nextOccurrence('2026-11-09', 'biweekly'), '2026-11-23');
  assert.equal(nextOccurrence('2028-02-29', 'yearly'), '2029-02-28');
});

test('a bill on the 31st returns to the 31st after a short month', () => {
  let date = '2026-01-31';
  const dates = [];
  for (let i = 0; i < 4; i += 1) {
    date = nextOccurrence(date, 'monthly', 31);
    dates.push(date);
  }
  assert.deepEqual(dates, ['2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31']);
  assert.equal(nextOccurrence('2031-02-28', 'yearly', 29), '2032-02-29'); // back on the leap day
  assert.equal(nextOccurrence('2026-11-09', 'weekly', 31), '2026-11-16'); // weekly ignores the anchor
});

test('anchorDayOf: stored day for monthly and yearly, the current date otherwise', () => {
  const nextDueDate = new Date('2026-02-28T00:00:00Z');
  assert.equal(anchorDayOf({ frequency: 'monthly', dueDay: 31, nextDueDate }), 31);
  assert.equal(anchorDayOf({ frequency: 'yearly', dueDay: 29, nextDueDate }), 29);
  assert.equal(anchorDayOf({ frequency: 'monthly', dueDay: null, nextDueDate }), 28); // row from before dueDay existed
  assert.equal(anchorDayOf({ frequency: 'weekly', dueDay: 5, nextDueDate }), 28); // a stale day is never used
});

test('isIsoDate rejects impossible dates', () => {
  assert.equal(isIsoDate('2026-02-30'), false);
  assert.equal(isIsoDate('2026-2-3'), false);
  assert.equal(isIsoDate('2026-02-03'), true);
});
