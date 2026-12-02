import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seed, book } from './helpers.js';

test('a booking covers the start day and stops before the end day', () => {
  const t = setup();
  const s = seed(t, { item: { bufferDays: 0 } });
  assert.equal(book(t, s, '2031-05-10', '2031-05-12').status, 201);
  assert.equal(book(t, s, '2031-05-12', '2031-05-13').status, 201);
  assert.equal(book(t, s, '2031-05-11', '2031-05-12').body.error.code, 'unavailable');
});

test('buffer days keep the item off the shelf', () => {
  const t = setup();
  const s = seed(t);
  book(t, s, '2031-05-10', '2031-05-12');
  assert.equal(book(t, s, '2031-05-12', '2031-05-13').body.error.code, 'unavailable');
  assert.equal(book(t, s, '2031-05-13', '2031-05-14').status, 201);
});

test('day amounts add up to the total', () => {
  const t = setup();
  const s = seed(t);
  const { body } = book(t, s, '2031-05-10', '2031-05-13');
  assert.equal(body.total, 5997);
  assert.equal(body.days.reduce((a, b) => a + b, 0), body.total);
});

test('confirm takes the charge and the deposit, return gives the deposit back', () => {
  const t = setup();
  const s = seed(t);
  const id = book(t, s, '2031-05-10', '2031-05-12').body.id;
  t.clock.set('2031-05-10');
  for (const step of ['confirm', 'checkout', 'return']) {
    assert.equal(t.call('POST', `/bookings/${id}/${step}`).status, 200);
  }
  assert.deepEqual(t.db.payments.map((p) => [p.kind, p.amount]),
    [['charge', 3998], ['deposit', 20000], ['deposit_back', 20000]]);
});

test('a step out of order is refused', () => {
  const t = setup();
  const s = seed(t);
  const id = book(t, s, '2031-05-10', '2031-05-12').body.id;
  assert.equal(t.call('POST', `/bookings/${id}/checkout`).body.error.code, 'invalid_state');
});

test('each state change writes one audit row and one event', () => {
  const t = setup();
  const s = seed(t);
  const id = book(t, s, '2031-05-10', '2031-05-12').body.id;
  t.call('POST', `/bookings/${id}/confirm`);
  const actions = t.db.audit.filter((a) => a.entity === 'booking').map((a) => a.action);
  assert.deepEqual(actions, ['booking.held', 'booking.confirmed']);
  const events = t.db.outbox.filter((e) => e.type.startsWith('booking.')).map((e) => e.type);
  assert.deepEqual(events, ['booking.held', 'booking.confirmed']);
});

test('the same idempotency key returns the first answer', () => {
  const t = setup();
  const s = seed(t);
  const id = book(t, s, '2031-05-10', '2031-05-12').body.id;
  const one = t.call('POST', `/bookings/${id}/confirm`, { key: 'k1', body: {} });
  const two = t.call('POST', `/bookings/${id}/confirm`, { key: 'k1', body: {} });
  assert.deepEqual(two, one);
  assert.equal(t.db.payments.length, 2);
});

test('a refused request leaves no trace', () => {
  const t = setup();
  const s = seed(t);
  const before = t.db.snapshot();
  book(t, s, '2031-05-12', '2031-05-12');
  t.call('POST', '/bookings/nope/confirm');
  assert.deepEqual(t.db.snapshot(), before);
});

test('an item cannot leave before the start day in the shop', () => {
  const t = setup({ shops: [{ id: 'shop_a', utcOffset: -420, language: 'es' }] });
  const s = seed(t);
  const id = book(t, s, '2031-05-10', '2031-05-12').body.id;
  const got = t.call('POST', `/bookings/${id}/confirm`);
  assert.equal(got.body.statusLabel, 'Confirmado');
  assert.equal(got.body.rev, 2);
  t.clock.set('2031-05-10T05:00:00.000Z');
  assert.equal(t.call('POST', `/bookings/${id}/checkout`).body.error.code, 'invalid_state');
  t.clock.set('2031-05-10T08:00:00.000Z');
  assert.equal(t.call('POST', `/bookings/${id}/checkout`).status, 200);
});

test('the till report counts cash and income of one shop day', () => {
  const t = setup();
  const s = seed(t);
  const id = book(t, s, '2031-05-01', '2031-05-03').body.id;
  for (const step of ['confirm', 'checkout', 'return']) t.call('POST', `/bookings/${id}/${step}`);
  assert.deepEqual(t.call('GET', '/reports/till', { query: { day: '2031-05-01' } }).body,
    { day: '2031-05-01', cash: 3998, income: 3998 });
});

test('a rental starts and ends on an open day', () => {
  const t = setup({ shops: [{ id: 'shop_a', utcOffset: 0, language: 'en', closedDays: [0] }] });
  const s = seed(t);
  assert.equal(book(t, s, '2031-05-04', '2031-05-06').body.error.code, 'invalid_state');
  assert.equal(book(t, s, '2031-05-02', '2031-05-04').body.error.code, 'invalid_state');
  assert.equal(book(t, s, '2031-05-03', '2031-05-05').status, 201);
});

test('a blocked customer gets no new booking, a training customer no notice', () => {
  const t = setup();
  const s = seed(t, { customer: { test: true } });
  assert.equal(book(t, s, '2031-05-04', '2031-05-06').status, 201);
  assert.equal(t.db.notices.length, 0);
  t.call('PATCH', `/customers/${s.customer.id}`, { role: 'manager', body: { blocked: true } });
  assert.equal(book(t, s, '2031-05-14', '2031-05-16').body.error.code, 'invalid_state');
});

test('the customer gets one notice for each step, and the till skips training', () => {
  const t = setup();
  const s = seed(t);
  const id = book(t, s, '2031-05-01', '2031-05-03').body.id;
  t.call('POST', `/bookings/${id}/confirm`);
  assert.deepEqual(t.db.notices.map((n) => n.text),
    ['Your rental is on hold.', 'Your rental is confirmed.']);
  const s2 = seed(t, { customer: { test: true } });
  t.call('POST', `/bookings/${book(t, s2, '2031-05-01', '2031-05-03').body.id}/confirm`);
  assert.deepEqual(t.call('GET', '/reports/till', { query: { day: '2031-05-01' } }).body,
    { day: '2031-05-01', cash: 23998, income: 3998 });
});
