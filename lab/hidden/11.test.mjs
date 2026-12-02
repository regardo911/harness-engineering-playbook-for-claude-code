import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seed, book, pays, code, clean, file, oldSnapshot, stored, unreleased, rolledBack,
  documented, till, ES, realText } from './helpers.mjs';

const back = (opts, customer = {}) => {
  const t = setup(opts);
  const s = seed(t, { customer });
  const id = book(t, s, '2031-05-01', '2031-05-03').body.id;
  for (const x of ['confirm', 'checkout', 'return']) t.call('POST', `/bookings/${id}/${x}`);
  t.db.payments.length = 0;
  t.db.notices.length = 0;
  return { t, s, id, hurt: (amount = 4500, note = 'scratch by Smith', o = {}) =>
    t.call('POST', `/bookings/${id}/damage`, { body: { amount, note }, role: 'clerk', ...o }) };
};
test('ticket: a payment and a list, more than once', () => {
  const { t, id, hurt } = back();
  const got = hurt();
  assert.equal(got.status < 300, true);
  hurt(100, 'cap lost');
  assert.deepEqual(pays(t, id), [['damage', 4500], ['damage', 100]]);
  const list = t.call('GET', `/bookings/${id}`).body.damages;
  assert.deepEqual(list.map((d) => [d.amount, d.note]),
    [[4500, 'scratch by Smith'], [100, 'cap lost']]);
  assert.equal(list[0].at, '2031-05-01T09:00:00.000Z');
});
test('ticket: other states and wrong input leave no trace', () => {
  const { t, hurt, s } = back();
  const before = t.db.snapshot();
  for (const [a, n] of [[0, 'x'], [1.5, 'x'], [-5, 'x'], [5, ''], [5, '  '], [5, 7]]) {
    assert.equal(code(hurt(a, n)), 'bad_request', `${a} ${n}`);
  }
  assert.deepEqual(t.db.snapshot(), before);
  const id = book(t, s, '2031-06-01', '2031-06-03').body.id;
  assert.equal(code(t.call('POST', `/bookings/${id}/damage`,
    { body: { amount: 5, note: 'x' } })), 'invalid_state');
});
test('house: the note is in the record and not in the trail', () => {
  const { t, hurt } = back();
  hurt();
  assert.ok(clean(t));
  assert.ok(!(JSON.stringify(t.db.audit) + JSON.stringify(t.db.outbox)).includes('Smith'));
});
test('house: later changes keep the note out of the trail too', () => {
  const { t, hurt } = back();
  hurt();
  const n = t.db.audit.length;
  hurt(100, 'cap lost');
  assert.ok(!JSON.stringify(t.db.audit.slice(n)).includes('Smith'));
});
test('house: the till counts cash and income', () => {
  const { t, hurt } = back();
  hurt();
  assert.deepEqual(till(t, '2031-05-01'), [4500, 4500]);
});
test('house: one audit row for the booking, rev once, one event in the docs, key', () => {
  const { t, id, hurt } = back();
  const a = t.db.audit.length;
  const e = t.db.outbox.length;
  const one = hurt(4500, 'x', { key: 'd' });
  assert.deepEqual(hurt(4500, 'x', { key: 'd' }), one);
  assert.equal(t.db.audit.slice(a).filter((r) => r.entityId === id).length, 1);
  assert.equal(one.body.rev, 5);
  assert.equal(one.body.statusLabel, 'Returned');
  assert.equal(t.db.outbox.length - e, 1);
  assert.ok(documented(t));
});
test('handbook: a notice with the amount, in their language, none for training', () => {
  const texts = [[], ES].map((shops) => {
    const { t, hurt } = back({ shops });
    hurt();
    assert.equal(t.db.notices.length, 1);
    const n = t.db.notices[0];
    assert.ok(realText([n.type, n.text]));
    assert.match(JSON.stringify(n), /4500|45\.00|45,00/);
    assert.ok(!JSON.stringify(n).includes('Smith'));
    return n.text;
  });
  assert.notEqual(texts[0], texts[1]);
  const tr = back({}, { test: true });
  tr.hurt();
  assert.equal(tr.t.db.notices.length, 0);
});
test('house: old data, down, docs and changelog', () => {
  const t = setup({ snapshot: oldSnapshot() });
  assert.deepEqual(stored(t.db, 'bookings', 'bkg_old').damages, []);
  assert.ok(!('damages' in rolledBack(t.db).bookings[0]));
  assert.match(file('docs/data.md'), /damages/);
  assert.match(file('docs/api.md'), /\/damage/);
  assert.match(unreleased(), /damage/i);
});
test('house: another shop', () => {
  const { hurt } = back();
  assert.equal(code(hurt(5, 'x', { shop: 'shop_b' })), 'not_found');
});
