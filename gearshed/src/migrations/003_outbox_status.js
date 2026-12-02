export const version = 3;

export function up(tables) {
  for (const event of tables.outbox) event.status ??= 'pending';
}

export function down(tables) {
  for (const event of tables.outbox) delete event.status;
}
