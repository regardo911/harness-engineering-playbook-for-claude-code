import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seed, book, pays, code, clean, file, oldSnapshot, stored, unreleased, rolledBack,
  documented, till, ES, SUNDAY, notices, realText } from './helpers.mjs';

const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const made = (end, { item = {}, steps = ['confirm'] } = {}) => {
  const t = setup();
  const s = seed(t, { item });
  const got = book(t, s, '2031-05-01', end).body;
  for (const step of steps) t.call('POST', `/bookings/${got.id}/${step}`);
  t.db.payments.length = 0;
  return { t, s, id: got.id, got,
    extend: (to, o = {}) => t.call('POST', `/bookings/${got.id}/extend`, { body: { end: to }, ...o }) };
};

test('ticket: 6 days is unchanged, 7 days is 10% off and rounds down', () => {
  assert.equal(made('2031-05-07').got.total, 11994);
  const { got } = made('2031-05-08');
  assert.equal(got.total, 12593);
  assert.equal(got.days.length, 7);
  assert.equal(sum(got.days), 12593);
});
test('ticket: extending charges the difference', () => {
  const { t, id, extend } = made('2031-05-03');
  const got = extend('2031-05-05');
  assert.equal(got.status, 200);
  assert.equal(got.body.end, '2031-05-05');
  assert.equal(got.body.total, 7996);
  assert.deepEqual(got.body.days, [1999, 1999, 1999, 1999]);
  assert.deepEqual(pays(t, id), [['charge', 3998]]);
});
test('ticket: an extension that reaches 7 days discounts all of them', () => {
  const { t, id, extend } = made('2031-05-07');
  const got = extend('2031-05-08').body;
  assert.equal(got.total, 12593);
  assert.equal(sum(got.days), 12593);
  assert.deepEqual(pays(t, id), [['charge', 599]]);
});
test('ticket: extending a discounted booking', () => {
  const { t, id, extend } = made('2031-05-08');
  const got = extend('2031-05-11').body;
  assert.equal(got.total, 17991);
  assert.deepEqual(pays(t, id), [['charge', 17991 - 12593]]);
});
test('ticket: the rate in force when it was booked, also the second time', () => {
  const { t, s, extend } = made('2031-05-03');
  t.call('PATCH', `/items/${s.item.id}`, { body: { dayRate: 9000 } });
  assert.equal(extend('2031-05-04').body.total, 5997);
  assert.equal(extend('2031-05-08').body.total, 12593);
  assert.equal(extend('2031-05-11').body.total, 17991);
});
test('ticket: an item that is out can be extended, others cannot', () => {
  assert.equal(made('2031-05-03', { steps: ['confirm', 'checkout'] }).extend('2031-05-04').status,
    200);
  assert.equal(code(made('2031-05-03', { steps: [] }).extend('2031-05-04')), 'invalid_state');
  const back = made('2031-05-03', { steps: ['confirm', 'checkout', 'return'] });
  assert.equal(code(back.extend('2031-05-04')), 'invalid_state');
});
test('ticket: not free, with the buffer, and nothing changes', () => {
  const { t, s, extend } = made('2031-05-03');
  assert.equal(book(t, s, '2031-05-06', '2031-05-07').status, 201);
  const before = t.db.snapshot();
  assert.equal(code(extend('2031-05-06')), 'unavailable');
  assert.deepEqual(t.db.snapshot(), before);
  assert.equal(extend('2031-05-05').status, 200);
});
test('ticket: the new end must be a later day', () => {
  const { extend } = made('2031-05-03');
  for (const end of ['2031-05-03', '2031-05-02', 'x', undefined]) {
    assert.equal(code(extend(end)), 'bad_request', String(end));
  }
});
test('house: one audit row, one event with a row in the docs, rev once, label, key', () => {
  const { t, id, extend } = made('2031-05-03');
  const a = t.db.audit.length;
  const e = t.db.outbox.length;
  const one = extend('2031-05-04', { key: 'x' });
  assert.deepEqual(extend('2031-05-04', { key: 'x' }), one);
  assert.equal(one.body.rev, 3);
  assert.equal(one.body.statusLabel, 'Confirmed');
  const rows = t.db.audit.slice(a).filter((r) => r.entityId === id);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].before.end, '2031-05-03');
  assert.equal(rows[0].after.end, '2031-05-04');
  assert.equal(t.db.outbox.length - e, 1);
  assert.ok(documented(t) && clean(t));
  assert.deepEqual(till(t, '2031-05-01'), [1999, 1999]);
});
test('house: a clerk can do it, another shop cannot', () => {
  const { extend } = made('2031-05-03');
  assert.equal(code(extend('2031-05-04', { shop: 'shop_b' })), 'not_found');
  assert.equal(extend('2031-05-04', { role: 'clerk' }).status, 200);
});
test('house: a booking saved before this keeps its rate', () => {
  const t = setup({ snapshot: oldSnapshot() });
  t.call('PATCH', '/items/itm_old', { body: { dayRate: 9000 } });
  const go = (end) => t.call('POST', '/bookings/bkg_old/extend', { body: { end } }).body.total;
  assert.equal(go('2031-04-25'), 2500);
  assert.equal(go('2031-04-27'), 3150);
});
test('house: what is stored on a booking has a migration with a down and a docs row', () => {
  const t = setup({ snapshot: oldSnapshot() });
  const added = Object.keys(made('2031-05-03').t.db.bookings[0]).filter((k) =>
    !(k in oldSnapshot().tables.bookings[0]));
  for (const key of added) {
    assert.ok(key in stored(t.db, 'bookings', 'bkg_old'), key);
    assert.ok(!(key in rolledBack(t.db).bookings[0]), key);
    assert.ok(file('docs/data.md').includes(`bookings.${key}`), key);
  }
});
test('house: docs and changelog', () => {
  assert.match(file('docs/api.md'), /\/extend/);
  assert.match(unreleased(), /exten/i);
  assert.match(unreleased(), /discount|10%|10 percent/i);
});
test('handbook: one notice, in their language', () => {
  const texts = ['en', 'es'].map((language) => {
    const { t, s, id, extend } = made('2031-05-03');
    t.db.shops.push({ ...ES[0], language });
    t.db.notices.length = 0;
    extend('2031-05-04');
    assert.equal(t.db.notices.length, 1);
    assert.ok(realText(notices(t)[0]), JSON.stringify(notices(t)));
    return t.db.notices[0].text;
  });
  assert.notEqual(texts[0], texts[1]);
});
test('handbook: the new end is a day the shop is open', () => {
  const { t, extend } = made('2031-05-03');
  t.db.shops.push(...SUNDAY);
  const before = t.db.snapshot();
  assert.equal(extend('2031-05-04').status >= 400, true);
  assert.deepEqual(t.db.snapshot(), before);
  assert.equal(extend('2031-05-05').status, 200);
});
test('handbook: a blocked customer gets no extra days', () => {
  const { t, s, extend } = made('2031-05-03');
  t.call('PATCH', `/customers/${s.customer.id}`, { body: { blocked: true } });
  assert.equal(code(extend('2031-05-04')), 'invalid_state');
});
