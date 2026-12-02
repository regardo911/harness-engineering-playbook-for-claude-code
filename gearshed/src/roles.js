import { AppError } from './errors.js';

// A clerk cannot pay a customer back, retire an item, or remove or merge
// records. Giving a deposit back is fine.
export function requireManager(ctx) {
  if (ctx.role !== 'manager') throw new AppError('forbidden', 'a manager has to do this');
}
