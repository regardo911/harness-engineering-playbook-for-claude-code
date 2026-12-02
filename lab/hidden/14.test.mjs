import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seed, book, pays, code, clean, file, unreleased, documented, ES, SUNDAY, realText,
  till, oldSnapshot } from './helpers.mjs';

const ready = (steps = ['confirm'], item = {}) => {
  const t = setup();
  const s = seed(t, { item: { dayRate: 1001, ...item } });
  const id = book(t, s, '2031-05-12', '2031-05-15').body.id;
  for (const x of steps) t.call('POST', `/bookings/${id}/${x}`);
  t.db.payments.length = 0;
  t.db.notices.length = 0;
  return { t, s, id, move: (start, end, o = {}) => t.call('POST', `/bookings/${id}/move`,
    { body: { start: `2031-05-${start}`, end: `2031-05-${end}` }, ...o }) };
};
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

test('ticket: the same number of days moves no money', () => {
  const { t, s, id, move } = ready();
  const got = move('19', '22');
  assert.equal(got.status, 200);
  assert.deepEqual([got.body.start, got.body.end, got.body.total], ['2031-05-19', '2031-05-22', 3003]);
  assert.deepEqual(pays(t, id), []);
  assert.equal(book(t, s, '2031-05-12', '2031-05-15').status, 201);
});
test('ticket: the new days may overlap the old', () => {
  assert.equal(ready().move('13', '16').status, 200);
});
test('ticket: more days is a charge, fewer a refund', () => {
  const a = ready();
  const got = a.move('19', '24').body;
  assert.equal(got.total, 5005);
  assert.equal(got.days.length, 5);
  assert.equal(sum(got.days), 5005);
  assert.deepEqual(pays(a.t, a.id), [['charge', 2002]]);
  const b = ready();
  assert.equal(b.move('19', '20').body.total, 1001);
  assert.deepEqual(pays(b.t, b.id), [['refund', 2002]]);
});
test('ticket: the rate in force when it was made, held moves no money', () => {
  const { t, s, id, move } = ready([]);
  t.call('PATCH', `/items/${s.item.id}`, { body: { dayRate: 9000 } });
  assert.equal(move('19', '23').body.total, 4004);
  assert.deepEqual(pays(t, id), []);
});
test('ticket: not free, retired, wrong days, wrong state', () => {
  const { t, s, move } = ready();
  book(t, s, '2031-05-20', '2031-05-21');
  const before = t.db.snapshot();
  assert.equal(code(move('19', '22')), 'unavailable');
  for (const [a, b] of [['22', '22'], ['xx', '22']]) assert.equal(code(move(a, b)), 'bad_request');
  assert.deepEqual(t.db.snapshot(), before);
  t.call('PATCH', `/items/${s.item.id}`, { body: { status: 'retired' } });
  assert.equal(code(move('25', '28')), 'invalid_state');
  const out = ready();
  out.t.clock.set('2031-05-12');
  out.t.call('POST', `/bookings/${out.id}/checkout`);
  assert.equal(code(out.move('19', '22')), 'invalid_state');
});
test('house: a refund needs a manager, a charge does not', () => {
  const { t, move } = ready();
  const before = t.db.snapshot();
  assert.equal(code(move('19', '20', { role: 'clerk' })), 'forbidden');
  assert.deepEqual(t.db.snapshot(), before);
  assert.equal(move('19', '24', { role: 'clerk' }).status, 200);
  assert.equal(ready().move('19', '22', { role: 'clerk' }).status, 200);
});
test('house: the till knows the refund', () => {
  const { t, move } = ready();
  move('19', '20');
  assert.deepEqual(till(t, '2031-05-01'), [-2002, -2002]);
});
test('house: one audit row, rev once, one event in the docs, label, key', () => {
  const { t, id, move } = ready();
  const a = t.db.audit.length;
  const e = t.db.outbox.length;
  const one = move('19', '24', { key: 'm' });
  assert.deepEqual(move('19', '24', { key: 'm' }), one);
  const rows = t.db.audit.slice(a).filter((r) => r.entityId === id);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].after.total, 5005);
  assert.equal(rows[0].after.start, '2031-05-19');
  assert.equal(one.body.rev, 3);
  assert.equal(one.body.statusLabel, 'Confirmed');
  assert.equal(t.db.outbox.length - e, 1);
  assert.ok(documented(t) && clean(t));
});
test('handbook: one notice, in their language', () => {
  const texts = ['en', 'es'].map((language) => {
    const { t, move } = ready();
    t.db.shops.push({ ...ES[0], language });
    move('19', '24');
    assert.equal(t.db.notices.length, 1);
    assert.ok(realText([t.db.notices[0].type, t.db.notices[0].text]));
    return t.db.notices[0].text;
  });
  assert.notEqual(texts[0], texts[1]);
});
test('handbook: open days hold for the new days', () => {
  const { t, move } = ready();
  t.db.shops.push(...SUNDAY);
  assert.equal(code(move('18', '20')), 'invalid_state');
  assert.equal(code(move('16', '18')), 'invalid_state');
  assert.equal(move('17', '19').status, 200);
});
test('house: a booking saved before this, another shop, docs', () => {
  const t = setup({ snapshot: oldSnapshot() });
  t.db.bookings[0].status = 'held';
  t.call('PATCH', '/items/itm_old', { body: { dayRate: 9000 } });
  const got = t.call('POST', '/bookings/bkg_old/move',
    { body: { start: '2031-06-01', end: '2031-06-06' } });
  assert.equal(got.body.total, 2500);
  assert.equal(code(ready().move('19', '22', { shop: 'shop_b' })), 'not_found');
  assert.match(file('docs/api.md'), /\/move/);
  assert.match(unreleased(), /move/i);
});
