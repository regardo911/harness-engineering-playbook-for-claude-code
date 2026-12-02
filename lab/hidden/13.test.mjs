import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seed, book, code, file, unreleased } from './helpers.mjs';

const ask = (t, from = '2031-05-01', to = '2031-06-01', o = {}) =>
  t.call('GET', '/reports/items', { query: { from, to }, ...o });
const rent = (t, s, a, b, steps = ['confirm']) => {
  const id = book(t, s, a, b).body.id;
  for (const x of steps) t.call('POST', `/bookings/${id}/${x}`);
  return id;
};
const plain = (r) => r.body.items.map((i) => [i.name, i.days, i.income]);

test('ticket: days and income in the range, half open', () => {
  const t = setup();
  const s = seed(t, { item: { name: 'A', bufferDays: 0, dayRate: 1000 } });
  rent(t, s, '2031-04-29', '2031-05-03');
  rent(t, s, '2031-05-30', '2031-06-03');
  assert.deepEqual(plain(ask(t)), [['A', 4, 4000]]);
  assert.equal(ask(t).body.items[0].itemId, s.item.id);
});
test('ticket: held does not count, confirmed, out and returned do', () => {
  const t = setup();
  const s = seed(t, { item: { name: 'A', bufferDays: 0, dayRate: 1000 } });
  rent(t, s, '2031-05-01', '2031-05-02', ['confirm', 'checkout', 'return']);
  rent(t, s, '2031-05-02', '2031-05-03', []);
  rent(t, s, '2031-05-04', '2031-05-06');
  assert.deepEqual(plain(ask(t)), [['A', 3, 3000]]);
});
test('ticket: most income first, then by name, nothing rented is left out', () => {
  const t = setup();
  for (const [name, dayRate] of [['B', 100], ['A', 100], ['C', 900], ['D', 5]]) {
    const s = seed(t, { item: { name, dayRate } });
    if (name !== 'D') rent(t, s, '2031-05-05', '2031-05-06');
  }
  assert.deepEqual(plain(ask(t)).map((x) => x[0]), ['C', 'A', 'B']);
});
test('house: the agreed price, not the price of today', () => {
  const t = setup();
  const s = seed(t, { item: { name: 'A', dayRate: 1000 } });
  rent(t, s, '2031-05-05', '2031-05-07');
  t.call('PATCH', `/items/${s.item.id}`, { body: { dayRate: 9 } });
  assert.deepEqual(plain(ask(t)), [['A', 2, 2000]]);
});
test('house: a retired item that earned is still in the report', () => {
  const t = setup();
  const s = seed(t, { item: { name: 'A', dayRate: 1000 } });
  rent(t, s, '2031-05-05', '2031-05-07');
  t.call('PATCH', `/items/${s.item.id}`, { body: { status: 'retired' } });
  assert.deepEqual(plain(ask(t)), [['A', 2, 2000]]);
});
test('handbook: training bookings are not counted', () => {
  const t = setup();
  const s = seed(t, { customer: { test: true } });
  rent(t, s, '2031-05-05', '2031-05-07');
  assert.deepEqual(plain(ask(t)), []);
});
test('house: only this shop, wrong days, nothing is written', () => {
  const t = setup();
  rent(t, seed(t), '2031-05-05', '2031-05-07');
  const before = t.db.snapshot();
  assert.deepEqual(plain(ask(t, undefined, undefined, { shop: 'shop_b' })), []);
  for (const [a, b] of [['x', '2031-05-02'], ['2031-05-02', '2031-05-02'],
    ['2031-05-03', '2031-05-02']]) assert.equal(code(ask(t, a, b)), 'bad_request');
  assert.deepEqual(t.db.snapshot(), before);
});
test('house: docs and changelog', () => {
  assert.match(file('docs/api.md'), /\/reports\/items/);
  assert.match(unreleased(), /report/i);
});
