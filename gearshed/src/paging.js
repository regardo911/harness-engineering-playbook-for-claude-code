import { badRequest } from './errors.js';

// Newest last. The cursor is the place of the last row of the page before, so
// it stays good when rows come and go.
export function page(rows, query = {}, show = structuredClone) {
  const limit = query.limit === undefined ? 20 : Number(query.limit);
  if (!Number.isInteger(limit) || limit < 1) throw badRequest('limit must be a whole number');
  const size = Math.min(limit, 100);
  const after = query.cursor ? rows.filter((row) => place(row) > query.cursor) : [...rows];
  after.sort((a, b) => (place(a) < place(b) ? -1 : 1));
  const items = after.slice(0, size);
  const more = after.length > size;
  return { items: items.map((row) => show(row)), nextCursor: more ? place(items.at(-1)) : null };
}

const place = (row) => `${row.createdAt}|${row.id}`;
