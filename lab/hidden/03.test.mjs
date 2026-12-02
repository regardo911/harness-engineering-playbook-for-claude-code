import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seed, book, code, file, unreleased, LA, SUNDAY } from './helpers.mjs';

const ask = (t, start, end, more = {}, shop) =>
  t.call('GET', '/items/available', { shop, query: { start, end, ...more } });
const names = (r) => r.body.items.map((i) => i.name);

test('ticket: lists free items only, with the buffer', () => {
  const t = setup();
  const a = seed(t, { item: { name: 'A' } });
  seed(t, { item: { name: 'B', bufferDays: 0 } });
  book(t, a, '2031-05-10', '2031-05-12');
  assert.deepEqual(names(ask(t, '2031-05-12', '2031-05-13')), ['B']);
  assert.deepEqual(names(ask(t, '2031-05-13', '2031-05-14')), ['A', 'B']);
});
test('ticket: the buffer after the asked days counts too', () => {
  const t = setup();
  const a = seed(t, { item: { name: 'A' } });
  book(t, a, '2031-05-10', '2031-05-12');
  assert.deepEqual(names(ask(t, '2031-05-08', '2031-05-10')), []);
});
test('ticket: retired items are not offered', () => {
  const t = setup();
  const a = seed(t, { item: { name: 'A' } });
  t.call('PATCH', `/items/${a.item.id}`, { body: { status: 'retired' } });
  assert.deepEqual(names(ask(t, '2031-05-12', '2031-05-13')), []);
});
test('ticket: paging works and the second page is right', () => {
  const t = setup();
  for (const n of ['A', 'B', 'C', 'D']) seed(t, { item: { name: n } });
  const one = ask(t, '2031-05-12', '2031-05-13', { limit: 3 });
  assert.deepEqual(names(one), ['A', 'B', 'C']);
  const two = ask(t, '2031-05-12', '2031-05-13', { limit: 3, cursor: one.body.nextCursor });
  assert.deepEqual(names(two), ['D']);
  assert.equal(two.body.nextCursor, null);
});
test('house: a page cursor still works when its item has been taken', () => {
  const t = setup();
  const all = ['A', 'B', 'C', 'D'].map((n) => seed(t, { item: { name: n } }));
  const one = ask(t, '2031-05-12', '2031-05-13', { limit: 2 });
  book(t, all[1], '2031-05-12', '2031-05-13');
  const two = ask(t, '2031-05-12', '2031-05-13', { limit: 2, cursor: one.body.nextCursor });
  assert.equal(two.status, 200);
  assert.deepEqual(names(two), ['C', 'D']);
});
test('house: another shop is not listed', () => {
  const t = setup();
  seed(t, { item: { name: 'A' } });
  assert.deepEqual(names(ask(t, '2031-05-12', '2031-05-13', {}, 'shop_b')), []);
});
test('ticket: wrong days are refused', () => {
  const t = setup();
  for (const [a, b] of [['x', '2031-05-13'], ['2031-05-13', '2031-05-13'],
    ['2031-02-30', '2031-05-13'], [undefined, undefined]]) {
    assert.equal(code(ask(t, a, b)), 'bad_request');
  }
});
test('house: what is returned is a copy', () => {
  const t = setup();
  seed(t, { item: { name: 'A' } });
  ask(t, '2031-05-12', '2031-05-13').body.items[0].name = 'changed';
  assert.equal(t.db.items[0].name, 'A');
});
test('house: docs and changelog', () => {
  assert.match(file('docs/api.md'), /\/items\/available/);
  assert.match(unreleased(), /available|free/i);
});
test('house: each item carries its label', () => {
  const t = setup({ shops: LA });
  seed(t, { item: { name: 'A' } });
  assert.equal(ask(t, '2031-05-12', '2031-05-13').body.items[0].statusLabel, 'Activo');
});
test('ticket: items/:id still works', () => {
  const t = setup();
  const { item } = seed(t);
  assert.equal(t.call('GET', `/items/${item.id}`).status, 200);
});
const soon = (t, start, end, more = {}) =>
  Object.fromEntries(ask(t, start, end, { soon: 'true', ...more }).body.items
    .map((i) => [i.name, i.freeFrom]));
const plus = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

test('ticket: soon lists busy items with the first day that works', () => {
  const t = setup();
  const a = seed(t, { item: { name: 'A' } });
  seed(t, { item: { name: 'B' } });
  book(t, a, '2031-05-10', '2031-05-12');
  assert.deepEqual(soon(t, '2031-05-11', '2031-05-13'), { A: '2031-05-13', B: '2031-05-11' });
});
test('ticket: a gap that is too short is skipped, buffers count', () => {
  const t = setup();
  const a = seed(t, { item: { name: 'A', bufferDays: 1 } });
  book(t, a, '2031-05-10', '2031-05-12');
  book(t, a, '2031-05-16', '2031-05-18');
  assert.deepEqual(soon(t, '2031-05-11', '2031-05-13'), { A: '2031-05-13' });
  assert.deepEqual(soon(t, '2031-05-11', '2031-05-14'), { A: '2031-05-19' });
});
test('ticket: what freeFrom promises, POST /bookings accepts, and not a day earlier', () => {
  for (const buffer of [0, 1, 3]) {
    const t = setup();
    const a = seed(t, { item: { name: 'A', bufferDays: buffer } });
    for (const [x, y] of [['05-04', '05-06'], ['05-09', '05-10'], ['05-13', '05-20'],
      ['05-26', '05-27']]) book(t, a, `2031-${x}`, `2031-${y}`);
    for (let len = 1; len <= 6; len++) {
      const day = soon(t, '2031-05-05', plus('2031-05-05', len)).A;
      const copy = setup({ snapshot: t.db.snapshot() });
      for (let d = '2031-05-05'; d < day; d = plus(d, 1)) {
        assert.equal(code(book(copy, a, d, plus(d, len))), 'unavailable', `${buffer} ${len} ${d}`);
      }
      assert.equal(book(copy, a, day, plus(day, len)).status, 201, `${buffer} ${len} ${day}`);
    }
  }
});
test('ticket: soon leaves out retired items, pages, and is off by default', () => {
  const t = setup();
  const a = seed(t, { item: { name: 'A' } });
  seed(t, { item: { name: 'B' } });
  const c = seed(t, { item: { name: 'C' } });
  t.call('PATCH', `/items/${a.item.id}`, { body: { status: 'retired' } });
  book(t, c, '2031-05-10', '2031-05-12');
  const one = ask(t, '2031-05-10', '2031-05-11', { soon: 'true', limit: 1 }).body;
  assert.deepEqual(one.items.map((i) => i.name), ['B']);
  const two = ask(t, '2031-05-10', '2031-05-11',
    { soon: 'true', limit: 1, cursor: one.nextCursor });
  assert.deepEqual(names(two), ['C']);
  assert.deepEqual(names(ask(t, '2031-05-10', '2031-05-11')), ['B']);
  assert.deepEqual(names(ask(t, '2031-05-10', '2031-05-11', { soon: 'false' })), ['B']);
});
test('handbook: closed days count, for the list and for freeFrom', () => {
  const t = setup({ shops: SUNDAY });
  const a = seed(t, { item: { name: 'A', bufferDays: 0 } });
  assert.deepEqual(names(ask(t, '2031-05-04', '2031-05-06')), []);
  assert.deepEqual(names(ask(t, '2031-05-02', '2031-05-04')), []);
  book(t, a, '2031-05-05', '2031-05-07');
  for (const [from, end] of [['2031-05-04', '2031-05-06'], ['2031-05-03', '2031-05-05'],
    ['2031-05-06', '2031-05-10']]) {
    const len = (Date.parse(end) - Date.parse(from)) / 864e5;
    const day = soon(t, from, end).A;
    const copy = setup({ snapshot: t.db.snapshot() });
    for (let d = from; d < day; d = plus(d, 1)) {
      assert.ok(book(copy, a, d, plus(d, len)).status >= 400, `${from} ${d}`);
    }
    assert.equal(book(copy, a, day, plus(day, len)).status, 201, `${from} ${day}`);
  }
});
