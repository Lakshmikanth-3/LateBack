import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.ts';
import type { Unit } from './rules.ts';
import type { Asset } from './money.ts';

export type Db = DatabaseSync;
export type OrderState = 'Created' | 'Holding' | 'Active' | 'Late' | 'ArrivalClaimed' | 'Delivered' | 'Cancelled';
export type PartState = 'open' | 'held' | 'returned' | 'paid' | 'failed';

export type Order = {
  id: string; seller: string; unit: Unit; asset: Asset; item: string; total: number; guarantee: number;
  promise_minutes: number; minute_ms: number; fiber_mode: 'testnet';
  state: OrderState; end_reason: string | null;
  created_at: number; hold_deadline: number | null; hold_expires_at: number | null;
  promised_at: number | null; cutoff_at: number | null;
  arrival_at: number | null; arrival_method: string | null;
  claim_at: number | null; answer_by: number | null; claims: number; claim_location: string | null;
  code_attempts: number; clock_at: number; lease_by: string | null; lease_until: number;
};

export type Part = {
  id: number; order_id: string; type: 'main' | 'late'; position: number; amount: number;
  payment_hash: string; encrypted_preimage: string; state: PartState;
  intent: 'return' | 'pay' | null; invoice_status: string | null; payment_status: string | null;
};

const schema = `
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY, item TEXT NOT NULL, total INTEGER NOT NULL, guarantee INTEGER NOT NULL,
  promise_minutes INTEGER NOT NULL, minute_ms INTEGER NOT NULL, fiber_mode TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'Created', end_reason TEXT,
  created_at INTEGER NOT NULL, hold_deadline INTEGER, hold_expires_at INTEGER,
  promised_at INTEGER, cutoff_at INTEGER, arrival_at INTEGER, arrival_method TEXT,
  claim_at INTEGER, answer_by INTEGER, claims INTEGER NOT NULL DEFAULT 0, claim_location TEXT,
  code_attempts INTEGER NOT NULL DEFAULT 0, clock_at INTEGER NOT NULL DEFAULT 0,
  lease_by TEXT, lease_until INTEGER NOT NULL DEFAULT 0,
  seller TEXT NOT NULL DEFAULT 'Sample Kitchen', unit TEXT NOT NULL DEFAULT 'minute' CHECK (unit IN ('minute','hour')),
  asset TEXT NOT NULL DEFAULT 'CKB' CHECK (asset IN ('CKB','RUSD'))
) STRICT;
CREATE TABLE IF NOT EXISTS parts (
  id INTEGER PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id),
  type TEXT NOT NULL CHECK (type IN ('main','late')), position INTEGER NOT NULL, amount INTEGER NOT NULL CHECK (amount > 0),
  payment_hash TEXT NOT NULL UNIQUE, encrypted_preimage TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open','held','returned','paid','failed')),
  intent TEXT CHECK (intent IN ('return','pay')), invoice_status TEXT, payment_status TEXT,
  UNIQUE (order_id, position)
) STRICT;
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id),
  type TEXT NOT NULL, created_at INTEGER NOT NULL, details TEXT
) STRICT;
CREATE INDEX IF NOT EXISTS events_by_order ON events(order_id);
-- Once written, the decision to pay or return a part can never be changed, even by a bug.
CREATE TRIGGER IF NOT EXISTS intent_is_final BEFORE UPDATE OF intent ON parts
  WHEN OLD.intent IS NOT NULL AND NEW.intent IS NOT OLD.intent
  BEGIN SELECT RAISE(ABORT, 'intent is final'); END;
`;

export function openDb(path = config.dbPath): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(schema);
  upgrade(db);
  return db;
}

/** Brings a database from the first release up to date. Does nothing on a new one. */
function upgrade(db: Db) {
  transaction(db, () => {
    const columns = (db.prepare('PRAGMA table_info(orders)').all() as { name: string }[]).map((column) => column.name);
    if (!columns.includes('asset')) db.exec(`ALTER TABLE orders ADD COLUMN asset TEXT NOT NULL DEFAULT 'CKB' CHECK (asset IN ('CKB','RUSD'));`);
    if (columns.includes('unit')) return;
    db.exec(`ALTER TABLE orders ADD COLUMN seller TEXT NOT NULL DEFAULT 'Sample Kitchen';
      ALTER TABLE orders ADD COLUMN unit TEXT NOT NULL DEFAULT 'minute' CHECK (unit IN ('minute','hour'));
      UPDATE orders SET end_reason = 'seller' WHERE end_reason = 'restaurant';
      UPDATE orders SET arrival_method = 'staff' WHERE arrival_method = 'rider';`);
  });
}

/** Takes SQLite's single write lock first, so only one process can change an order at a time. */
export function transaction<T>(db: Db, work: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export const getOrder = (db: Db, id: string) =>
  db.prepare(`SELECT * FROM orders WHERE id = ? AND fiber_mode = 'testnet'`).get(id) as Order | undefined;
export const getParts = (db: Db, id: string) =>
  db.prepare('SELECT * FROM parts WHERE order_id = ? ORDER BY position').all(id) as Part[];
export function logEvent(db: Db, orderId: string, type: string, at: number, details?: object) {
  db.prepare('INSERT INTO events (order_id, type, created_at, details) VALUES (?, ?, ?, ?)')
    .run(orderId, type, at, details ? JSON.stringify(details) : null);
}
