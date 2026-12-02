import { shopOf } from './shops.js';

// Every status in both languages. A missing one shows up raw on the
// customer's screen.
const LABELS = {
  item: {
    active: { en: 'Active', es: 'Activo' },
    retired: { en: 'Retired', es: 'Retirado' },
  },
  booking: {
    held: { en: 'On hold', es: 'Reservado' },
    confirmed: { en: 'Confirmed', es: 'Confirmado' },
    out: { en: 'Out', es: 'Entregado' },
    returned: { en: 'Returned', es: 'Devuelto' },
  },
};

export const label = (kind, status, language) => LABELS[kind]?.[status]?.[language] ?? status;

// What a reply shows: a copy of the record with the label of its status.
export function view(ctx, record) {
  const copy = structuredClone(record);
  return { ...copy, statusLabel: label(copy.kind, copy.status, shopOf(ctx).language) };
}
