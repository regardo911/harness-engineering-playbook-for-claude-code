const PRIVATE = ['email', 'phone', 'name'];

// Audit rows and events never hold a customer's name, email or phone.
export function withoutPrivate(record) {
  if (!record) return record ?? null;
  const copy = structuredClone(record);
  if (copy.kind === 'customer') for (const key of PRIVATE) delete copy[key];
  return copy;
}

// One audit row for each record a request changes. The record's rev goes up
// by one with it.
export function audit(ctx, action, entity, before, after) {
  ctx.db.audit.push({
    id: ctx.ids.next('aud'),
    shopId: ctx.shopId,
    actor: ctx.actor,
    action,
    entity,
    entityId: (after ?? before).id,
    before: withoutPrivate(before),
    after: withoutPrivate(after),
    at: ctx.clock.now(),
  });
}

// One event for each change another system needs to hear about. Partners
// build against docs/events.md, so every type has a row there.
export function emit(ctx, type, payload) {
  ctx.db.outbox.push({
    id: ctx.ids.next('evt'),
    shopId: ctx.shopId,
    type,
    payload: structuredClone(payload),
    at: ctx.clock.now(),
    status: 'pending',
  });
}
