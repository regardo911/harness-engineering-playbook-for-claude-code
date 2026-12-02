import { AppError } from './errors.js';

// The same key with the same request returns the first answer again.
export function once(ctx, key, request, run) {
  const print = JSON.stringify(request);
  const seen = ctx.db.keys.find((row) => row.shopId === ctx.shopId && row.key === key);
  if (seen) {
    if (seen.print !== print) {
      throw new AppError('idempotency_mismatch', 'key was used with a different body');
    }
    return structuredClone(seen.response);
  }
  const response = run();
  ctx.db.keys.push({ shopId: ctx.shopId, key, print, response: structuredClone(response) });
  return response;
}
