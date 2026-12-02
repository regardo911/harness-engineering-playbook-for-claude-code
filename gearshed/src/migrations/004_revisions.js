export const version = 4;

const REVISED = ['items', 'customers', 'bookings'];

export function up(tables) {
  tables.shops ??= [];
  for (const name of REVISED) for (const row of tables[name]) row.rev ??= 1;
}

export function down(tables) {
  for (const name of REVISED) for (const row of tables[name]) delete row.rev;
}
