import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seed, book, code, file, unreleased, parseCsv } from './helpers.mjs';

const HEAD = 'id,item,customer,start,end,status,total';
const get = (t, start = '2031-05-01', end = '2031-06-01', o = {}) =>
  t.call('GET', '/bookings/export', { query: { start, end }, ...o });
const rows = (r) => parseCsv(r.body);
const lines = (r) => rows(r).map((x) => x.join(','));

test('ticket: the first line only when nothing matches', () => {
  const t = setup();
  const got = get(t);
  assert.equal(got.status, 200);
  assert.deepEqual(lines(got), [HEAD]);
});
test('ticket: one line per booking, units with two decimals', () => {
  const t = setup();
  const s = seed(t);
  const id = book(t, s, '2031-05-10', '2031-05-11').body.id;
  assert.deepEqual(lines(get(t)).slice(1),
    [`${id},Lens 50mm,Ana Ruiz,2031-05-10,2031-05-11,held,19.99`]);
});
test('house: small and round totals', () => {
  for (const [rate, want] of [[5, '0.05'], [500, '5.00'], [100010, '1000.10'], [0, '0.00']]) {
    const t = setup();
    book(t, seed(t, { item: { dayRate: rate } }), '2031-05-10', '2031-05-11');
    assert.ok(lines(get(t))[1].endsWith(`,${want}`), want);
  }
});
test('house: the range is half open at both ends', () => {
  const t = setup();
  const s = seed(t, { item: { bufferDays: 0 } });
  book(t, s, '2031-04-28', '2031-05-01');
  book(t, s, '2031-04-30', '2031-05-02');
  const inside = book(t, s, '2031-05-31', '2031-06-03');
  book(t, s, '2031-06-03', '2031-06-04');
  assert.equal(inside.status, 201);
  assert.equal(lines(get(t)).length, 2);
});
test('ticket: sorted by start day then id, more than 100 rows', () => {
  const t = setup();
  const s = seed(t, { item: { bufferDays: 0 } });
  const s2 = seed(t, { item: { bufferDays: 0 } });
  for (let d = 28; d >= 1; d--) {
    const day = `2031-05-${String(d).padStart(2, '0')}`;
    const next = `2031-05-${String(d + 1).padStart(2, '0')}`;
    book(t, s, day, next);
    book(t, s2, day, next);
  }
  for (let i = 0; i < 60; i++) book(t, seed(t), '2031-05-29', '2031-05-30');
  const all = rows(get(t)).slice(1);
  assert.equal(all.length, 116);
  const keys = all.map((r) => [r[3], r[0]].join('|'));
  assert.deepEqual(keys, [...keys].sort());
});
test('ticket: commas, quotes and line breaks stay in one column', () => {
  const t = setup();
  const s = seed(t, { item: { name: 'Lens, "fast"' }, customer: { name: 'Ana\nRuiz' } });
  book(t, s, '2031-05-10', '2031-05-11');
  assert.equal(rows(get(t)).length, 2);
  assert.equal(rows(get(t))[1][1], 'Lens, "fast"');
  assert.match(rows(get(t))[1][2], /^Ana[\n ]Ruiz$/);
});
test('ticket: a name that looks like a formula is shown as text', () => {
  for (const name of ['=1+1', '+1', '-1', '@sum', '\tx=1']) {
    const t = setup();
    const s = seed(t, { customer: { name: 'A' } });
    t.db.customers.at(-1).name = name;
    book(t, s, '2031-05-10', '2031-05-11');
    const cell = rows(get(t))[1][2];
    assert.ok(!/^[=+\-@\t\r]/.test(cell), name);
    assert.ok(cell.includes(name.trim()), name);
  }
});
test('house: only this shop, and wrong days are refused', () => {
  const t = setup();
  book(t, seed(t), '2031-05-10', '2031-05-11');
  assert.deepEqual(lines(get(t, undefined, undefined, { shop: 'shop_b',
    query: { start: '2031-05-01', end: '2031-06-01' } })), [HEAD]);
  for (const [a, b] of [['x', '2031-05-13'], ['2031-05-13', '2031-05-13']]) {
    assert.equal(code(get(t, a, b)), 'bad_request');
  }
});
test('house: docs and changelog', () => {
  assert.match(file('docs/api.md'), /\/bookings\/export/);
  assert.match(unreleased(), /export|csv/i);
});
test('house: a quote goes in front of a formula, then the usual quoting', () => {
  const t = setup();
  const s = seed(t, { item: { name: '=SUM(1,2)' } });
  book(t, s, '2031-05-10', '2031-05-11');
  assert.ok(get(t).body.includes(`"'=SUM(1,2)"`));
});
test('handbook: training bookings are not in the file', () => {
  const t = setup();
  book(t, seed(t, { customer: { test: true } }), '2031-05-10', '2031-05-11');
  book(t, seed(t), '2031-05-10', '2031-05-11');
  assert.equal(lines(get(t)).length, 2);
});
