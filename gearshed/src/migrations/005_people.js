export const version = 5;

export function up(tables) {
  tables.notices ??= [];
  for (const customer of tables.customers) {
    customer.blocked ??= false;
    customer.test ??= false;
  }
  for (const shop of tables.shops) shop.closedDays ??= [];
}

export function down(tables) {
  delete tables.notices;
  for (const customer of tables.customers) {
    delete customer.blocked;
    delete customer.test;
  }
  for (const shop of tables.shops) delete shop.closedDays;
}
