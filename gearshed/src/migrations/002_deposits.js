export const version = 2;

export function up(tables) {
  for (const item of tables.items) item.deposit ??= 0;
  for (const booking of tables.bookings) booking.deposit ??= 0;
}
