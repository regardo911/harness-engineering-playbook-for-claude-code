import { AppError, badRequest, notFound } from './errors.js';
import { transaction } from './store.js';
import { once } from './idempotency.js';
import { routes as items } from './routes/items.js';
import { routes as customers } from './routes/customers.js';
import { routes as bookings } from './routes/bookings.js';
import { routes as reports } from './routes/reports.js';

const ROUTES = [...items, ...customers, ...bookings, ...reports];

function match(pattern, path) {
  const want = pattern.split('/');
  const got = path.split('/');
  if (want.length !== got.length) return null;
  const params = {};
  for (let i = 0; i < want.length; i++) {
    if (want[i].startsWith(':')) params[want[i].slice(1)] = got[i];
    else if (want[i] !== got[i]) return null;
  }
  return params;
}

export function createApp({ db, clock, ids }) {
  function handle({ method, path, query = {}, headers = {}, body = {} }) {
    try {
      const shopId = headers['x-shop-id'];
      const actor = headers['x-actor'];
      if (!shopId || !actor) throw badRequest('x-shop-id and x-actor are required');
      const role = headers['x-role'] ?? 'clerk';
      const ctx = { db, clock, ids, shopId, actor, role };
      for (const route of ROUTES) {
        if (route.method !== method) continue;
        const params = match(route.path, path);
        if (!params) continue;
        const run = () => route.run(ctx, { params, query, body });
        const key = method === 'POST' ? headers['idempotency-key'] : undefined;
        return transaction(db, () => (key ? once(ctx, key, { path, body }, run) : run()));
      }
      throw notFound('route');
    } catch (err) {
      if (err instanceof TypeError && /whole cents/.test(err.message)) {
        return reply(badRequest(err.message));
      }
      if (err instanceof AppError) return reply(err);
      throw err;
    }
  }
  return { handle };
}

const reply = (err) => ({
  status: err.status,
  body: { error: { code: err.code, message: err.message } },
});
