// All amounts are whole cents. Rounding happens here and nowhere else.

export function assertCents(value, name) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new TypeError(`${name} must be whole cents`);
  }
  return value;
}

// What a customer pays rounds down. What a customer gets back rounds up.
export const chargePercent = (cents, percent) => Math.floor((cents * percent) / 100);
export const refundPercent = (cents, percent) => Math.ceil((cents * percent) / 100);

// Split an amount into n parts that add up to it. Early parts take the rest.
export function allocate(cents, n) {
  const base = Math.floor(cents / n);
  const rest = cents - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0));
}
