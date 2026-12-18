import type { Db } from './db.ts';
import type { Asset } from './money.ts';
import { lateMinutes } from './rules.ts';
import type { Unit } from './rules.ts';

/** The automated payment test uses this name. Its orders are real, but they are not a business, so public pages leave them out. */
export const TEST_SELLER = 'LateBack test run';
const NOT_TESTS = `o.seller <> '${TEST_SELLER}' AND o.item NOT LIKE 'Test:%'`;

/** Fiber lets one channel carry 125 payments in flight at once. */
export const IN_FLIGHT_LIMIT = 125;

type Row = { id: string; item: string; seller: string; asset: Asset; unit: Unit; total: number; state: string;
  promised_at: number | null; arrival_at: number | null; clock_at: number; minute_ms: number; returned: number; paid: number };

const finished = `SELECT o.id, o.item, o.seller, o.asset, o.unit, o.total, o.state, o.promised_at, o.arrival_at, o.clock_at, o.minute_ms,
  COALESCE(SUM(CASE WHEN p.state = 'returned' THEN p.amount END), 0) AS returned,
  COALESCE(SUM(CASE WHEN p.state = 'paid' THEN p.amount END), 0) AS paid
  FROM orders o JOIN parts p ON p.order_id = o.id
  WHERE o.fiber_mode = 'testnet' AND o.state IN ('Delivered', 'Cancelled') AND o.promised_at IS NOT NULL AND ${NOT_TESTS}`;

/** Public facts about a finished order. Never ids or links, so nobody can open someone else's order. */
const summary = (row: Row) => ({
  item: row.item, seller: row.seller, asset: row.asset, unit: row.unit, total: row.total, returned: row.returned, paid: row.paid,
  delivered: row.state === 'Delivered',
  late: lateMinutes(row.promised_at!, row.arrival_at ?? row.clock_at, row.minute_ms),
  endedAt: row.arrival_at ?? row.clock_at,
  fast: row.minute_ms < 60_000,
});
export type OrderSummary = ReturnType<typeof summary>;

/** What the whole service is doing right now, for the live network page. */
export function networkStats(db: Db) {
  const count = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
  const recent = db.prepare(`${finished} GROUP BY o.id ORDER BY COALESCE(o.arrival_at, o.clock_at) DESC LIMIT 10`).all() as Row[];
  const moved = db.prepare(`SELECT o.asset, COALESCE(SUM(CASE WHEN p.state = 'returned' THEN p.amount END), 0) AS returned,
    COALESCE(SUM(CASE WHEN p.state = 'paid' THEN p.amount END), 0) AS paid FROM orders o JOIN parts p ON p.order_id = o.id
    WHERE o.fiber_mode = 'testnet' GROUP BY o.asset`).all() as { asset: Asset; returned: number; paid: number }[];
  return {
    openOrders: count(`SELECT COUNT(*) AS n FROM orders WHERE fiber_mode = 'testnet' AND state IN ('Holding', 'Active', 'Late', 'ArrivalClaimed')`),
    heldParts: count(`SELECT COUNT(*) AS n FROM parts WHERE state = 'held'`),
    inFlightLimit: IN_FLIGHT_LIMIT,
    finishedOrders: count(`SELECT COUNT(*) AS n FROM orders WHERE fiber_mode = 'testnet' AND state IN ('Delivered', 'Cancelled') AND promised_at IS NOT NULL`),
    settledParts: count(`SELECT COUNT(*) AS n FROM parts WHERE state IN ('paid', 'returned')`),
    moved,
    recent: recent.map(summary),
  };
}

/** A seller's public record: every finished order under this business name. */
export function sellerProfile(db: Db, seller: string) {
  const rows = db.prepare(`${finished} AND o.seller = ? GROUP BY o.id ORDER BY COALESCE(o.arrival_at, o.clock_at) DESC`).all(seller) as Row[];
  const orders = rows.map(summary);
  return {
    seller, finished: orders.length,
    onTime: orders.filter((order) => order.delivered && order.late === 0).length,
    late: orders.filter((order) => order.delivered && order.late > 0).length,
    demo: orders.filter((order) => order.fast).length,
    missed: orders.filter((order) => !order.delivered).length,
    recent: orders.slice(0, 20),
  };
}
