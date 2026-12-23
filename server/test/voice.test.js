import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findAmount, readNumber, parseSpokenTransaction } from '../src/services/voice.js';
import { DEFAULT_CATEGORIES } from '../src/lib/defaults.js';

const categories = DEFAULT_CATEGORIES.map((c, i) => ({ id: i + 1, name: c.name, kind: c.kind }));
const idOf = (name) => categories.find((c) => c.name === name).id;
const vnd = (text) => parseSpokenTransaction(text, { categories, today: '2026-12-23', currency: 'VND' });
const usd = (text) => parseSpokenTransaction(text, { categories, today: '2026-12-23', currency: 'USD' });
const amount = (text, currency = 'VND') => findAmount(text, currency)?.value ?? null;

test('the example from the brief: "ăn phở 50 nghìn"', () => {
  assert.deepEqual(vnd('ăn phở 50 nghìn'), {
    type: 'expense',
    amount: 50000,
    categoryId: idOf('Food & Drinks'),
    description: 'Ăn phở',
    date: '2026-12-23',
  });
});

test('written numbers: thousands separators and decimal points', () => {
  assert.equal(readNumber('50.000'), 50000);
  assert.equal(readNumber('1,200'), 1200);
  assert.equal(readNumber('1.250.000'), 1250000);
  assert.equal(readNumber('12.50'), 12.5);
  assert.equal(readNumber('1,5'), 1.5);
  assert.equal(readNumber('1,234.56'), 1234.56);
});

test('Vietnamese amounts as recognisers write them', () => {
  assert.equal(amount('phở 50k'), 50000);
  assert.equal(amount('phở 50.000 đồng'), 50000);
  assert.equal(amount('phở 50.000đ'), 50000);
  assert.equal(amount('tiền nhà 3 triệu'), 3000000);
  assert.equal(amount('điện thoại 1 triệu 2'), 1200000);
  assert.equal(amount('điện thoại 1tr2'), 1200000);
  assert.equal(amount('học phí 1 triệu rưỡi'), 1500000);
  assert.equal(amount('giày 1,5 triệu'), 1500000);
  assert.equal(amount('laptop 15 củ'), 15000000);
  assert.equal(amount('xe 1 tỷ 2'), 1200000000);
  assert.equal(amount('đồ ăn 1 triệu 250 nghìn'), 1250000);
});

test('in VND the dropped thousands are added back', () => {
  assert.equal(amount('phở 50'), 50000);
  assert.equal(amount('áo 2 trăm'), 200000);
  assert.equal(amount('áo 2 trăm rưỡi'), 250000);
  assert.equal(amount('cà phê 3 chục'), 30000);
  // but not in other currencies
  assert.equal(amount('coffee 4', 'USD'), 4);
});

test('spoken number words', () => {
  assert.equal(amount('năm mươi nghìn'), 50000);
  assert.equal(amount('hai trăm năm mươi nghìn'), 250000);
  assert.equal(amount('một trăm linh năm nghìn'), 105000);
  assert.equal(amount('mười lăm nghìn'), 15000);
  assert.equal(amount('fifty dollars', 'USD'), 50);
  assert.equal(amount('twenty five k', 'USD'), 25000);
  assert.equal(amount('a hundred bucks', 'USD'), 100);
});

test('words that only look like numbers are not amounts', () => {
  // "năm" is also "year", "ba" is also "dad", "tấm" is in "cơm tấm"
  assert.equal(amount('ba mẹ cho 500k'), 500000);
  assert.equal(amount('cơm tấm 35 nghìn'), 35000);
  assert.equal(amount('năm nay mua áo 300k'), 300000);
  assert.equal(amount('ăn trưa'), null);
});

test('the price wins over a count', () => {
  assert.equal(amount('2 ly trà sữa 60k'), 60000);
  assert.equal(amount('3 coffees $12.50', 'USD'), 12.5);
});

test('English sentences', () => {
  assert.deepEqual(usd('coffee 4 dollars'), { type: 'expense', amount: 4, categoryId: idOf('Food & Drinks'), description: 'Coffee', date: '2026-12-23' });
  assert.deepEqual(usd('I spent $25 on gas yesterday'), { type: 'expense', amount: 25, categoryId: idOf('Transportation'), description: 'Gas', date: '2026-12-22' });
  assert.deepEqual(usd('salary 2,500 dollars'), { type: 'income', amount: 2500, categoryId: idOf('Salary'), description: 'Salary', date: '2026-12-23' });
});

test('income, dates and categories in Vietnamese', () => {
  const salary = vnd('nhận lương 10 triệu');
  assert.equal(salary.type, 'income');
  assert.equal(salary.categoryId, idOf('Salary'));
  assert.equal(salary.amount, 10000000);

  const allowance = vnd('mẹ cho 500 nghìn');
  assert.equal(allowance.type, 'income');
  assert.equal(allowance.categoryId, idOf('Allowance'));

  const grab = vnd('hôm qua đi grab hết 45 nghìn');
  assert.equal(grab.date, '2026-12-22');
  assert.equal(grab.categoryId, idOf('Transportation'));
  assert.equal(grab.description, 'Đi grab');

  assert.equal(vnd('hôm kia xem phim 120k').date, '2026-12-21');
  assert.equal(vnd('tiền nước 200 nghìn').categoryId, idOf('Bills & Utilities'));
  assert.equal(vnd('uống nước 10 nghìn').categoryId, idOf('Food & Drinks'));
  assert.equal(vnd('mua sách 150k').categoryId, idOf('Education'));
  assert.equal(vnd('hôm nay mình ăn bún bò 45k').description, 'Ăn bún bò');
});

test("the user's own Vietnamese category names are used", () => {
  const own = [
    { id: 91, name: 'Ăn uống', kind: 'expense' },
    { id: 92, name: 'Đi lại', kind: 'expense' },
    { id: 93, name: 'Thú cưng', kind: 'expense' },
  ];
  const parse = (text) => parseSpokenTransaction(text, { categories: own, today: '2026-12-23', currency: 'VND' });
  assert.equal(parse('ăn phở 50 nghìn').categoryId, 91);
  assert.equal(parse('đổ xăng 80k').categoryId, 92);
  // "đi chợ" is food, not "Đi lại"
  assert.equal(parse('đi chợ 200k').categoryId, 91);
  assert.equal(parse('thú cưng khám 300k').categoryId, 93);
});

test('nothing recognisable still gives a usable draft', () => {
  assert.deepEqual(vnd('ừm'), { type: 'expense', amount: null, categoryId: null, description: 'Ừm', date: '2026-12-23' });
});
