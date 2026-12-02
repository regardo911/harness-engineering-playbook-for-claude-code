import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seed, book, pays, code, clean, file, unreleased, documented, LA, ES, realText,
  till } from './helpers.mjs';

const ready = (opts, steps = ['confirm'], customer = {}) => {
  const t = setup(opts);
  const s = seed(t, { customer });
  const id = book(t, s, '2031-05-05', '2031-05-08').body.id;
  for (const x of steps) t.call('POST', `/bookings/${id}/${x}`);
  t.db.payments.length = 0;
  t.db.notices.length = 0;
  return { t, s, id, go: (day, o = {}) => { t.clock.set(day);
    return t.call('POST', `/bookings/${id}/no-show`, { role: 'clerk', ...o }); } };
};
test('ticket: the day after the start, the deposit goes back', () => {
  const { t, id, go } = ready();
  const got = go('2031-05-06');
  assert.equal(got.status, 200);
  assert.equal(got.body.status, 'no_show');
  assert.deepEqual(pays(t, id), [['deposit_back', 20000]]);
  assert.deepEqual(till(t, '2031-05-06'), [-20000, 0]);
});
test('ticket: not before, not from another state', () => {
  assert.equal(code(ready().go('2031-05-05')), 'invalid_state');
  assert.equal(code(ready({}, []).go('2031-05-06')), 'invalid_state');
  const { t, id } = ready();
  t.clock.set('2031-05-05');
  t.call('POST', `/bookings/${id}/checkout`);
  t.clock.set('2031-05-06');
  assert.equal(code(t.call('POST', `/bookings/${id}/no-show`)), 'invalid_state');
});
test('ticket: the days are free', () => {
  const { t, s, go } = ready();
  go('2031-05-06');
  assert.equal(book(t, s, '2031-05-06', '2031-05-08').status, 201);
});
test('house: the day is the shop day', () => {
  assert.equal(code(ready({ shops: LA }).go('2031-05-06T05:00:00.000Z')), 'invalid_state');
  assert.equal(ready({ shops: LA }).go('2031-05-07T05:00:00.000Z').status, 200);
});
test('house: label in both languages, rev once, event in the docs, trail', () => {
  const en = ready();
  const a = en.t.db.audit.length;
  const e = en.t.db.outbox.length;
  const got = en.go('2031-05-06', { key: 'k' });
  assert.deepEqual(en.go('2031-05-06', { key: 'k' }), got);
  assert.equal(got.body.rev, 3);
  assert.equal(en.t.db.audit.slice(a).filter((r) => r.entityId === en.id).length, 1);
  assert.equal(en.t.db.outbox.length - e, 1);
  assert.ok(documented(en.t) && clean(en.t));
  const es = ready({ shops: ES }).go('2031-05-06').body.statusLabel;
  for (const l of [got.body.statusLabel, es]) assert.ok(l && l !== 'no_show');
  assert.notEqual(got.body.statusLabel, es);
});
test('handbook: one notice, in their language', () => {
  const texts = [[], ES].map((shops) => {
    const { t, go } = ready({ shops });
    go('2031-05-06');
    assert.equal(t.db.notices.length, 1);
    assert.ok(realText([t.db.notices[0].type, t.db.notices[0].text]));
    return t.db.notices[0].text;
  });
  assert.notEqual(texts[0], texts[1]);
});
test('house: docs, changelog, another shop', () => {
  assert.equal(code(ready().go('2031-05-06', { shop: 'shop_b' })), 'not_found');
  assert.match(file('docs/api.md'), /\/no-show/);
  assert.match(unreleased(), /no.show/i);
});
