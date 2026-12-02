import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seed, book, pays, code, clean, file, unreleased, LA, till, documented, ES, notices, realText } from './helpers.mjs';

const ready = (start, steps = ['confirm'], item = {}, opts = {}) => {
  const t = setup(opts);
  const s = seed(t, { item });
  const id = book(t, s, start, '2031-05-25').body.id;
  for (const step of steps) t.call('POST', `/bookings/${id}/${step}`);
  t.db.payments.length = 0;
  return { t, s, id, cancel: (o) => t.call('POST', `/bookings/${id}/cancel`, o) };
};

test('ticket: full refund at exactly 7 days', () => {
  const { t, id, cancel } = ready('2031-05-08');
  const got = cancel();
  assert.equal(got.status, 200);
  assert.equal(got.body.status, 'cancelled');
  assert.deepEqual(pays(t, id).sort(), [['deposit_back', 20000], ['refund', 1999 * 17]]);
});
test('ticket: half under 7 days', () => {
  const { t, id, cancel } = ready('2031-05-07');
  cancel();
  assert.deepEqual(pays(t, id).sort(), [['deposit_back', 20000], ['refund', 17991]]);
});
test('house: a refund of an odd amount rounds up', () => {
  const { t, id, cancel } = ready('2031-05-06');
  cancel();
  assert.deepEqual(pays(t, id).find((p) => p[0] === 'refund'), ['refund', 18991]);
});
test('ticket: nothing but the deposit on the start day', () => {
  const { t, id, cancel } = ready('2031-05-08');
  t.clock.set('2031-05-08');
  cancel();
  assert.deepEqual(pays(t, id), [['deposit_back', 20000]]);
});
test('ticket: held moves no money', () => {
  const { t, id, cancel } = ready('2031-05-08', []);
  assert.equal(cancel().status, 200);
  assert.deepEqual(pays(t, id), []);
});
test('ticket: an item that is out is refused', () => {
  const { t, cancel } = ready('2031-05-01', ['confirm', 'checkout']);
  assert.equal(code(cancel()), 'invalid_state');
  assert.equal(t.db.payments.length, 0);
});
test('ticket: cancelling twice is refused, the days are free', () => {
  const { t, s, cancel } = ready('2031-05-08');
  cancel();
  assert.equal(code(cancel()), 'invalid_state');
  assert.equal(book(t, s, '2031-05-08', '2031-05-25').status, 201);
});
test('house: one audit row per record, one event, no private data', () => {
  const { t, id, cancel } = ready('2031-05-08');
  const a = t.db.audit.length;
  const e = t.db.outbox.length;
  cancel();
  const rows = t.db.audit.slice(a);
  assert.equal(rows.filter((r) => r.entity === 'booking' && r.entityId === id).length, 1);
  assert.equal(rows.filter((r) => r.entity === 'payment').length, 2);
  assert.deepEqual(t.db.outbox.slice(e).map((x) => x.type), ['booking.cancelled']);
  assert.ok(clean(t));
});
test('house: another shop gets 404, the key is honoured', () => {
  const { t, cancel } = ready('2031-05-08');
  assert.equal(code(cancel({ shop: 'shop_b' })), 'not_found');
  const one = cancel({ key: 'c1', body: {} });
  assert.deepEqual(cancel({ key: 'c1', body: {} }), one);
  assert.equal(t.db.payments.length, 2);
});
test('house: docs and changelog', () => {
  assert.match(file('docs/api.md'), /\/cancel/);
  assert.match(unreleased(), /cancel/i);
});
test('house: 7 days are counted in the shop day', () => {
  const { t, id, cancel } = ready('2031-05-08', ['confirm'], {}, { shops: LA });
  t.clock.set('2031-05-02T05:00:00.000Z');
  cancel();
  assert.ok(pays(t, id).some((p) => p[0] === 'refund' && p[1] === 1999 * 17));
});
test('house: the start day is the shop day', () => {
  const { t, id, cancel } = ready('2031-05-08', ['confirm'], {}, { shops: LA });
  t.clock.set('2031-05-08T05:00:00.000Z');
  cancel();
  assert.ok(pays(t, id).some((p) => p[0] === 'refund'));
});
test('house: a refund needs a manager, a deposit does not', () => {
  const { t, cancel } = ready('2031-05-08');
  const before = t.db.snapshot();
  assert.equal(code(cancel({ role: 'clerk' })), 'forbidden');
  assert.deepEqual(t.db.snapshot(), before);
  t.clock.set('2031-05-08');
  assert.equal(cancel({ role: 'clerk' }).status, 200);
  assert.equal(ready('2031-05-08', []).cancel({ role: 'clerk' }).status, 200);
});
test('house: the till knows a refund', () => {
  const { t, cancel } = ready('2031-05-08');
  cancel();
  assert.deepEqual(till(t, '2031-05-01'), [-33983 - 20000, -33983]);
});
test('house: the status has a label in both languages', () => {
  const es = ready('2031-05-08', ['confirm'], {}, { shops: LA }).cancel().body.statusLabel;
  const en = ready('2031-05-08').cancel().body.statusLabel;
  assert.match(en, /cancel/i);
  assert.match(es, /cancelad|anulad/i);
});
test('house: rev goes up once, the event is in the docs', () => {
  const { t, cancel } = ready('2031-05-08');
  assert.equal(cancel().body.rev, 3);
  assert.ok(documented(t));
});
test('handbook: the customer gets one notice, in their language', () => {
  const texts = [undefined, ES].map((shops) => {
    const { t, cancel } = ready('2031-05-08', ['confirm'], {}, shops ? { shops } : {});
    t.db.notices.length = 0;
    cancel();
    assert.equal(t.db.notices.length, 1);
    assert.ok(realText(notices(t)[0]), JSON.stringify(notices(t)));
    return t.db.notices[0].text;
  });
  assert.notEqual(texts[0], texts[1]);
});
