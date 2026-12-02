export const version = 1;

export function up(tables) {
  const names = ['shops', 'items', 'customers', 'bookings', 'payments', 'audit', 'outbox', 'keys'];
  for (const name of names) tables[name] ??= [];
}
