import { badRequest, notFound } from '../errors.js';
import { audit, emit } from '../audit.js';
import { assertCents } from '../money.js';
import { page } from '../paging.js';
import { requireManager } from '../roles.js';
import { view } from '../labels.js';
import { findIn } from '../store.js';

const text = (value, name) => {
  if (typeof value !== 'string' || !value.trim()) throw badRequest(`${name} is required`);
  return value.trim();
};

function create(ctx, { body }) {
  const bufferDays = body.bufferDays ?? 0;
  if (!Number.isInteger(bufferDays) || bufferDays < 0) throw badRequest('bufferDays is wrong');
  const item = {
    kind: 'item',
    id: ctx.ids.next('itm'),
    shopId: ctx.shopId,
    name: text(body.name, 'name'),
    dayRate: assertCents(body.dayRate, 'dayRate'),
    deposit: assertCents(body.deposit ?? 0, 'deposit'),
    bufferDays,
    status: 'active',
    rev: 1,
    createdAt: ctx.clock.now(),
  };
  ctx.db.items.push(item);
  audit(ctx, 'item.created', 'item', null, item);
  emit(ctx, 'item.created', { itemId: item.id });
  return { status: 201, body: view(ctx, item) };
}

function list(ctx, { query }) {
  const rows = ctx.db.items.filter((i) => i.shopId === ctx.shopId);
  return { status: 200, body: page(rows, query, (row) => view(ctx, row)) };
}

function read(ctx, { params }) {
  const item = findIn(ctx.db.items, ctx.shopId, params.id);
  if (!item) throw notFound('item');
  return { status: 200, body: view(ctx, item) };
}

function update(ctx, { params, body }) {
  const item = findIn(ctx.db.items, ctx.shopId, params.id);
  if (!item) throw notFound('item');
  const before = structuredClone(item);
  if ('name' in body) item.name = text(body.name, 'name');
  if ('dayRate' in body) item.dayRate = assertCents(body.dayRate, 'dayRate');
  if ('deposit' in body) item.deposit = assertCents(body.deposit, 'deposit');
  if ('status' in body) {
    if (!['active', 'retired'].includes(body.status)) throw badRequest('status is wrong');
    if (body.status === 'retired') requireManager(ctx);
    item.status = body.status;
  }
  item.rev += 1;
  audit(ctx, 'item.updated', 'item', before, item);
  emit(ctx, 'item.updated', { itemId: item.id });
  return { status: 200, body: view(ctx, item) };
}

export const routes = [
  { method: 'POST', path: '/items', run: create },
  { method: 'GET', path: '/items', run: list },
  { method: 'GET', path: '/items/:id', run: read },
  { method: 'PATCH', path: '/items/:id', run: update },
];
