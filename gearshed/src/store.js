import { migrations } from './migrations/index.js';

export function emptySnapshot() {
  return { version: 0, tables: {} };
}

// Loads a snapshot of any age and brings it up to date.
export function openStore(snapshot = emptySnapshot()) {
  const data = structuredClone(snapshot);
  for (const m of migrations) {
    if (m.version <= data.version) continue;
    m.up(data.tables);
    data.version = m.version;
  }
  const db = data.tables;
  Object.defineProperty(db, 'snapshot', {
    enumerable: false,
    value: () => structuredClone({ version: data.version, tables: { ...db } }),
  });
  return db;
}

// Runs fn. If it throws, every table goes back to what it was.
export function transaction(db, fn) {
  const saved = structuredClone({ ...db });
  try {
    return fn();
  } catch (err) {
    for (const key of Object.keys(db)) delete db[key];
    Object.assign(db, saved);
    throw err;
  }
}

// Every lookup is by shop. Another shop's record does not exist.
export const findIn = (table, shopId, id) =>
  table.find((row) => row.shopId === shopId && row.id === id);
