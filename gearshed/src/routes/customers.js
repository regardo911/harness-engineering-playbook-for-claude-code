import { badRequest, notFound } from '../errors.js';
import { audit, emit } from '../audit.js';
import { requireManager } from '../roles.js';
import { findIn } from '../store.js';

function create(ctx, { body }) {
  for (const key of ['name', 'email']) {
    if (typeof body[key] !== 'string' || !body[key].trim()) throw badRequest(`${key} is required`);
  }
  const customer = {
    kind: 'customer',
    id: ctx.ids.next('cus'),
    shopId: ctx.shopId,
    name: body.name.trim(),
    email: body.email.trim().toLowerCase(),
    phone: body.phone ?? null,
    blocked: false,
    test: body.test === true,
    rev: 1,
    createdAt: ctx.clock.now(),
  };
  ctx.db.customers.push(customer);
  audit(ctx, 'customer.created', 'customer', null, customer);
  emit(ctx, 'customer.created', { customerId: customer.id });
  return { status: 201, body: structuredClone(customer) };
}

function read(ctx, { params }) {
  const customer = findIn(ctx.db.customers, ctx.shopId, params.id);
  if (!customer) throw notFound('customer');
  return { status: 200, body: structuredClone(customer) };
}

function block(ctx, { params, body }) {
  requireManager(ctx);
  const customer = findIn(ctx.db.customers, ctx.shopId, params.id);
  if (!customer) throw notFound('customer');
  if (typeof body.blocked !== 'boolean') throw badRequest('blocked must be true or false');
  const before = structuredClone(customer);
  customer.blocked = body.blocked;
  customer.rev += 1;
  audit(ctx, 'customer.updated', 'customer', before, customer);
  emit(ctx, 'customer.updated', { customerId: customer.id });
  return { status: 200, body: structuredClone(customer) };
}

export const routes = [
  { method: 'POST', path: '/customers', run: create },
  { method: 'GET', path: '/customers/:id', run: read },
  { method: 'PATCH', path: '/customers/:id', run: block },
];
