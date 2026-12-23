import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET ??= 'test';
process.env.DATABASE_URL ??= 'mysql://u:p@localhost:3306/test';
const { computeDailyPlan, reservedBills, billsStillDue } = await import('../src/services/planner.js');
const { alertLevel, fitNotification } = await import('../src/services/alerts.js');
const { isUnusual } = await import('../src/services/maintenance.js');

const cat = (over = {}) => ({ categoryId: 1, name: 'Food', limitCents: 0, spentBeforeCents: 0, spentTodayCents: 0, reservedCents: 0, ...over });

test('$600 left with 20 days to go gives $30 a day', () => {
  const plan = computeDailyPlan({ daysLeft: 20, categories: [cat({ limitCents: 100000, spentBeforeCents: 40000 })] });
  assert.equal(plan.dailyLimitCents, 3000);
  assert.equal(plan.leftoverCents, 3000);
  assert.equal(plan.status, 'on_track');
});

test('spending $15 of $30 leaves $15 and raises tomorrow', () => {
  const plan = computeDailyPlan({ daysLeft: 20, categories: [cat({ limitCents: 100000, spentBeforeCents: 40000, spentTodayCents: 1500 })] });
  assert.equal(plan.leftoverCents, 1500);
  assert.equal(plan.tomorrowLimitCents, Math.floor(58500 / 19));
  // Sweeping the leftover into savings uses it up today and tomorrow goes back to ~$30.
  const swept = computeDailyPlan({ daysLeft: 20, categories: [cat({ limitCents: 100000, spentBeforeCents: 40000, spentTodayCents: 1500 })], sweptTodayCents: 1500 });
  assert.equal(swept.leftoverCents, 0);
  assert.equal(swept.tomorrowLimitCents, 3000);
});

test('upcoming bills and earlier sweeps are set aside', () => {
  const plan = computeDailyPlan({
    daysLeft: 10,
    categories: [cat({ limitCents: 30000, spentBeforeCents: 5000, reservedCents: 5000 })],
    sweptBeforeCents: 2000,
    unbudgetedBeforeCents: 1000,
  });
  assert.equal(plan.poolCents, 17000);
  assert.equal(plan.dailyLimitCents, 1700);
});

test('category shares add up to the daily limit and overspending is flagged', () => {
  const plan = computeDailyPlan({
    daysLeft: 3,
    categories: [
      cat({ categoryId: 1, limitCents: 10000 }),
      cat({ categoryId: 2, limitCents: 5000, spentTodayCents: 6000 }),
      cat({ categoryId: 3, limitCents: 1000, spentBeforeCents: 4000 }), // already overspent: contributes nothing
    ],
  });
  assert.equal(plan.categories.reduce((s, c) => s + c.suggestedCents, 0), plan.dailyLimitCents);
  assert.equal(plan.categories[2].suggestedCents, 0);
  assert.equal(plan.status, 'over');
  assert.equal(plan.overspentCents, 6000 - plan.dailyLimitCents);
});

test('never negative, never divides by zero', () => {
  const plan = computeDailyPlan({ daysLeft: 0, categories: [cat({ limitCents: 1000, spentBeforeCents: 5000 })] });
  assert.equal(plan.dailyLimitCents, 0);
  assert.equal(plan.tomorrowLimitCents, 0);
});

test('reservedBills counts every occurrence left in the month', () => {
  const d = (iso) => new Date(`${iso}T00:00:00Z`);
  const { byCategory, bills } = reservedBills(
    [
      { id: 1, categoryId: 7, amount: '10.00', frequency: 'weekly', nextDueDate: d('2026-11-10'), endDate: null, description: 'Laundry' },
      { id: 2, categoryId: 8, amount: '400.00', frequency: 'monthly', nextDueDate: d('2026-12-01'), endDate: null, description: 'Rent' },
    ],
    '2026-11-10',
    '2026-12-01',
  );
  assert.equal(byCategory.get(7), 3000); // 10th, 17th, 24th
  assert.equal(byCategory.has(8), false); // next month
  assert.equal(bills.length, 3);
});

test('reservedBills keeps a month-end bill on its own day', () => {
  const d = (iso) => new Date(`${iso}T00:00:00Z`);
  const { bills } = reservedBills(
    [{ id: 1, categoryId: 7, amount: '400.00', frequency: 'monthly', nextDueDate: d('2026-02-28'), dueDay: 31, endDate: null, description: 'Rent' }],
    '2026-02-01',
    '2026-05-01',
  );
  assert.deepEqual(bills.map((b) => b.date), ['2026-02-28', '2026-03-31', '2026-04-30']);
});

test('reservedBills includes bills due today and overdue bills', () => {
  const d = (iso) => new Date(`${iso}T00:00:00Z`);
  const { byCategory, bills } = reservedBills(
    [
      { id: 1, categoryId: 3, amount: '50.00', frequency: 'monthly', nextDueDate: d('2026-12-23'), endDate: null, description: 'Phone plan' },
      { id: 2, categoryId: 3, amount: '12.00', frequency: 'monthly', nextDueDate: d('2026-12-20'), endDate: null, description: 'Internet' },
      { id: 3, categoryId: 4, amount: '6.99', frequency: 'monthly', nextDueDate: d('2026-12-30'), endDate: null, description: 'Music' },
    ],
    '2026-12-23',
    '2027-01-01',
  );
  assert.deepEqual(bills.map((b) => b.description), ['Internet', 'Phone plan', 'Music']);
  assert.equal(byCategory.get(3), 6200);
  assert.equal(byCategory.get(4), 699);
});

test('bills still due are listed even when the month has no budget', () => {
  const d = (iso) => new Date(`${iso}T00:00:00Z`);
  const bills = billsStillDue(
    [
      { id: 1, categoryId: 3, amount: '15.00', frequency: 'monthly', nextDueDate: d('2026-12-25'), endDate: null, description: 'Phone plan' },
      { id: 2, categoryId: 8, amount: '400.00', frequency: 'monthly', nextDueDate: d('2027-01-01'), endDate: null, description: 'Rent' },
    ],
    '2026-12-23',
  );
  assert.equal(bills.length, 1);
  assert.equal(bills[0].description, 'Phone plan');
  assert.equal(bills[0].amountCents, 1500);
});

test('paying a bill due today does not raise the daily limit or count as overspending', () => {
  const daysLeft = 11;
  const unpaid = computeDailyPlan({
    daysLeft,
    categories: [cat({ limitCents: 30000, reservedCents: 5000 })],
  });
  assert.equal(unpaid.dailyLimitCents, 2272); // $250 / 11 days
  assert.equal(unpaid.leftoverCents, 2272);
  assert.equal(unpaid.status, 'on_track');

  const paid = computeDailyPlan({
    daysLeft,
    categories: [cat({ limitCents: 30000, spentTodayCents: 5000, reservedCents: 0, paidTodayCents: 5000 })],
  });
  assert.equal(paid.dailyLimitCents, unpaid.dailyLimitCents);
  assert.equal(paid.leftoverCents, unpaid.leftoverCents);
  assert.equal(paid.spentTodayCents, 0);
  assert.equal(paid.status, 'on_track');
  assert.equal(paid.overspentCents, 0);
  assert.equal(paid.categories[0].monthRemainingCents, 25000);
});

test('fitNotification cuts text to the column sizes', () => {
  const description = 'x'.repeat(255); // the longest bill description the API accepts
  const fitted = fitNotification({ type: 'bill_reminder', title: `Upcoming bill: ${description}`, message: 'Due today.', dedupeKey: 'bill:1:2026-12-22' });
  assert.equal(fitted.title.length, 120);
  assert.ok(fitted.title.endsWith('…'));
  assert.equal(fitted.message, 'Due today.'); // short text is untouched
  assert.equal(fitted.dedupeKey, 'bill:1:2026-12-22');
  assert.equal(fitted.tip, undefined);
  // 120 emoji are 120 characters for MySQL although they are 240 UTF-16 units in JavaScript.
  assert.equal(fitNotification({ title: '💸'.repeat(120), message: 'm' }).title, '💸'.repeat(120));
  assert.equal([...fitNotification({ title: '💸'.repeat(121), message: 'm' }).title].length, 120);
  assert.equal([...fitNotification({ title: 't', message: 'm'.repeat(501), tip: 'p'.repeat(301) }).message].length, 500);
  assert.equal(fitNotification({ title: 't', message: 'm', tip: 'p'.repeat(301) }).tip.length, 300);
});

test('alertLevel: highest threshold reached, "over" only when really over', () => {
  const t = [50, 80, 100];
  assert.equal(alertLevel(12499, 25000, t), null);
  assert.deepEqual(alertLevel(12500, 25000, t), { level: 50 });
  assert.deepEqual(alertLevel(21250, 25000, t), { level: 80 });
  assert.deepEqual(alertLevel(25000, 25000, t), { level: 100 });
  assert.deepEqual(alertLevel(25001, 25000, t), { level: 'over' });
  assert.deepEqual(alertLevel(25001, 25000, []), { level: 'over' }); // even with all thresholds off
  assert.equal(alertLevel(500, 0, t), null);
});

test('isUnusual needs both +35% and +$10 over the weekly average', () => {
  assert.equal(isUnusual(5000, 0), null);
  assert.equal(isUnusual(5000, 16000), null); // avg 40 -> +25%
  assert.equal(isUnusual(1400, 2000), null); // +180% but less than $10 more
  assert.deepEqual(isUnusual(5400, 16000), { percent: 35, weeklyAverageCents: 4000 });
});
