import * as m001 from './001_init.js';
import * as m002 from './002_deposits.js';
import * as m003 from './003_outbox_status.js';
import * as m004 from './004_revisions.js';
import * as m005 from './005_people.js';

// Applied in order. A shipped migration is never edited; add a new one, with
// up, down and a row in docs/data.md.
export const migrations = [m001, m002, m003, m004, m005];
