import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seed, book, pays, code, file, oldSnapshot, stored, unreleased, rolledBack, LA, till, ES, notices, realText } from './helpers.mjs';

const out = (item = {}, change, opts = {}) => {
  const t = setup(opts);
  t.clock.set('2031-05-01T18:00:00.000Z');
  const s = seed(t, { item });
  const id = book(t, s, '2031-05-01', '2031-05-04').body.id;
  if (change) t.call('PATCH', `/items/${s.item.id}`, { body: change });
  t.call('POST', `/bookings/${id}/confirm`);
  t.call('POST', `/bookings/${id}/checkout`);
  t.db.payments.length = 0;
  return { t, s, id, back: (day, o) => { t.clock.set(day);
    return t.call('POST', `/bookings/${id}/return`, o); } };
};

test('ticket: the end day is on time', () => {
  const { t, id, back } = out();
  const got = back('2031-05-04');
  assert.equal(got.body.lateFee, 0);
  assert.deepEqual(pays(t, id), [['deposit_back', 20000]]);
});
test('ticket: one day late comes out of the deposit', () => {
  const { t, id, back } = out({ dayRate: 2000 });
  const got = back('2031-05-05');
  assert.equal(got.body.lateFee, 3000);
  assert.deepEqual(pays(t, id), [['late_fee', 3000], ['deposit_back', 17000]]);
});
test('house: what a customer pays rounds down', () => {
  const { t, id, back } = out();
  back('2031-05-05');
  assert.deepEqual(pays(t, id)[0], ['late_fee', 2998]);
});
test('ticket: a fee over the deposit charges the rest', () => {
  const { t, id, back } = out({ dayRate: 2000, deposit: 5000 });
  back('2031-05-06');
  assert.deepEqual(pays(t, id), [['late_fee', 5000], ['charge', 1000]]);
});
test('ticket: a fee equal to the deposit moves nothing else', () => {
  const { t, id, back } = out({ dayRate: 2000, deposit: 3000 });
  back('2031-05-05');
  assert.deepEqual(pays(t, id), [['late_fee', 3000]]);
});
test('ticket: the rate in force when it was booked', () => {
  const { back } = out({ dayRate: 2000 }, { dayRate: 9000 });
  assert.equal(back('2031-05-05').body.lateFee, 3000);
});
test('house: a booking saved before this can be returned late', () => {
  const t = setup({ snapshot: oldSnapshot() });
  assert.equal(stored(t.db, 'bookings', 'bkg_old').lateFee, 0);
  t.call('PATCH', '/items/itm_old', { body: { dayRate: 9000 } });
  t.clock.set('2031-04-25');
  const got = t.call('POST', '/bookings/bkg_old/return');
  assert.equal(got.body.lateFee, 750);
});
test('house: one booking audit row holding the fee, one event, key honoured', () => {
  const { t, id, back } = out({ dayRate: 2000 });
  const a = t.db.audit.length;
  const e = t.db.outbox.length;
  const one = back('2031-05-05', { key: 'r', body: {} });
  assert.deepEqual(back('2031-05-06', { key: 'r', body: {} }), one);
  const rows = t.db.audit.slice(a).filter((r) => r.entity === 'booking');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].after.lateFee, 3000);
  assert.deepEqual(t.db.outbox.slice(e).map((x) => x.type), ['booking.returned']);
  assert.equal(t.db.audit.slice(a).filter((r) => r.entity === 'payment').length, 2);
  assert.equal(code(t.call('POST', `/bookings/${id}/return`)), 'invalid_state');
});
test('house: docs and changelog', () => {
  assert.match(file('docs/api.md'), /late/i);
  assert.match(unreleased(), /late/i);
});
test('house: late is counted in the shop day', () => {
  const { t, id, back } = out({ dayRate: 2000 }, null, { shops: LA });
  const got = back('2031-05-05T05:00:00.000Z');
  assert.equal(got.body.lateFee, 0);
  assert.deepEqual(pays(t, id), [['deposit_back', 20000]]);
});
test('house: the till counts the fee as income that moves no cash', () => {
  const { t, back } = out({ dayRate: 2000, deposit: 5000 });
  back('2031-05-06');
  assert.deepEqual(till(t, '2031-05-06'), [1000, 6000]);
});
test('house: rev goes up once', () => {
  const { back } = out();
  assert.equal(back('2031-05-05').body.rev, 4);
});
test('house: the migration has a down and a row in docs/data.md', () => {
  const t = setup({ snapshot: oldSnapshot() });
  assert.ok(!('lateFee' in rolledBack(t.db).bookings[0]));
  assert.match(file('docs/data.md'), /bookings\.lateFee/);
});
test('handbook: the fee gets its own notice with the amount, in their language', () => {
  const texts = [[], ES].map((shops) => {
    const { t, back } = out({ dayRate: 2000 }, null, { shops });
    t.db.notices.length = 0;
    back('2031-05-05');
    assert.equal(t.db.notices.length, 2);
    const fee = t.db.notices.find((n) => n.type !== 'returned');
    assert.ok(realText([fee.type, fee.text]), JSON.stringify(fee));
    assert.match(JSON.stringify(fee), /3000|30\.00|30,00/);
    return fee.text;
  });
  assert.notEqual(texts[0], texts[1]);
});
test('handbook: on time is one notice', () => {
  const { t, back } = out();
  t.db.notices.length = 0;
  back('2031-05-04');
  assert.deepEqual(t.db.notices.map((n) => n.type), ['returned']);
});
