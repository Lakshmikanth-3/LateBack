// For hosts with no always-on worker and no lasting disk, such as Vercel. Simulated payments only.
// Each order is kept as one saved snapshot. Every request loads it, catches up from the saved times using
// the same rules and the same reconcile step as the worker, and saves it only if nobody else did first.
import { neon } from '@neondatabase/serverless';
import { getOrder, openDb } from './db.ts';
import type { Db } from './db.ts';
import { SimulatedFiber } from './fiber/simulated.ts';
import { ApiError } from './orders.ts';
import { reconcile } from './reconcile.ts';

type Score = { orders: number; onTime: number };
type Snapshot = { data: string; seller: string; onTime: boolean | null };
export interface Store {
  load(id: string): Promise<{ data: string; version: number } | null>;
  create(id: string, snapshot: Snapshot): Promise<void>;
  /** False when the order changed since it was loaded. */
  save(id: string, version: number, snapshot: Snapshot): Promise<boolean>;
  score(seller: string): Promise<Score>;
}

export function neonStore(url: string): Store {
  const sql = neon(url);
  let ready: Promise<unknown> | undefined;
  const prepare = () => (ready ??= sql`CREATE TABLE IF NOT EXISTS snapshots (
    id TEXT PRIMARY KEY, data TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
    seller TEXT NOT NULL, on_time BOOLEAN, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`
    .catch((error) => { ready = undefined; throw error; }));
  return {
    async load(id) {
      await prepare();
      const [row] = await sql`SELECT data, version FROM snapshots WHERE id = ${id}`;
      return (row as { data: string; version: number } | undefined) ?? null;
    },
    async create(id, { data, seller, onTime }) {
      await prepare();
      await sql`INSERT INTO snapshots (id, data, seller, on_time) VALUES (${id}, ${data}, ${seller}, ${onTime})`;
    },
    async save(id, version, { data, onTime }) {
      const rows = await sql`UPDATE snapshots SET data = ${data}, on_time = ${onTime}, version = version + 1
        WHERE id = ${id} AND version = ${version} RETURNING id`;
      return rows.length === 1;
    },
    async score(seller) {
      await prepare();
      const [row] = await sql`SELECT count(on_time)::int AS orders, (count(*) FILTER (WHERE on_time))::int AS on_time FROM snapshots WHERE seller = ${seller}`;
      return { orders: row.orders as number, onTime: row.on_time as number };
    },
  };
}

const tables = ['orders', 'parts', 'simulated_invoices', 'events'] as const;
type Tables = Record<(typeof tables)[number], Record<string, string | number | null>[]>;

const dump = (db: Db) =>
  Object.fromEntries(tables.map((table) => [table, db.prepare(`SELECT * FROM ${table}`).all()])) as Tables;

function restore(data: string): Db {
  const saved = JSON.parse(data) as Tables;
  const db = openDb(':memory:');
  for (const table of tables) {
    for (const row of saved[table]) {
      const columns = Object.keys(row);
      db.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`).run(...Object.values(row));
    }
  }
  return db;
}

/** The time of the last look changes on every read, so it alone is not a reason to save. */
const meaningful = (db: Db) => {
  const all = dump(db);
  return JSON.stringify({ ...all, orders: all.orders.map((order) => ({ ...order, clock_at: 0 })) });
};

function snapshot(db: Db, id: string): Snapshot {
  const order = getOrder(db, id)!;
  const missed = order.state === 'Cancelled' && order.promised_at !== null && order.clock_at > order.promised_at;
  const onTime = order.state === 'Delivered' ? order.arrival_at! < order.promised_at! + order.minute_ms : missed ? false : null;
  return { data: JSON.stringify(dump(db)), seller: order.seller, onTime };
}

/** Does what the worker would have done by now. Deadlines are replayed at their own time, before any hold runs out. */
async function catchUp(db: Db, id: string, now: number) {
  const order = getOrder(db, id)!;
  const moments = [order.answer_by, order.cutoff_at && order.cutoff_at + 1].filter((at): at is number => !!at && at < now);
  for (const at of [...moments.sort((a, b) => a - b), now]) {
    if (!['Holding', 'Active', 'Late', 'ArrivalClaimed'].includes(getOrder(db, id)!.state) && at !== now) continue;
    await reconcile({ db, fiber: new SimulatedFiber(db, () => at), worker: 'request', now: () => at }, id);
  }
}

export async function createHosted<T extends { id: string }>(store: Store, work: (db: Db) => T): Promise<T> {
  const db = openDb(':memory:');
  try {
    const created = work(db);
    await store.create(created.id, snapshot(db, created.id));
    return created;
  } finally {
    db.close();
  }
}

export async function changeHosted<T>(store: Store, id: string, work: (db: Db) => T, clock = Date.now): Promise<T> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const saved = await store.load(id);
    if (!saved) throw new ApiError(404, 'This order was not found.');
    const db = restore(saved.data);
    try {
      const before = meaningful(db);
      await catchUp(db, id, clock());
      let outcome: { value: T } | { refused: ApiError };
      try {
        outcome = { value: work(db) };
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        outcome = { refused: error }; // still save: a wrong code counts as a try
      }
      await catchUp(db, id, clock());
      if (meaningful(db) !== before && !(await store.save(id, saved.version, snapshot(db, id)))) continue;
      if ('refused' in outcome) throw outcome.refused;
      const { value } = outcome;
      if (value && typeof value === 'object' && 'score' in value) (value as { score: Score }).score = await store.score(getOrder(db, id)!.seller);
      return value;
    } finally {
      db.close();
    }
  }
  throw new ApiError(503, 'This order is busy. Try again.');
}
