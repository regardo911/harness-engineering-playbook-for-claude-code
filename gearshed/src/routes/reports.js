import { parseDay } from '../dates.js';
import { till } from '../till.js';

function tillReport(ctx, { query }) {
  parseDay(query.day, 'day');
  return { status: 200, body: till(ctx, query.day) };
}

export const routes = [
  { method: 'GET', path: '/reports/till', run: tillReport },
];
