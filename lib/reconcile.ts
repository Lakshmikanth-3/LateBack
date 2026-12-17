import { getOrder, getParts, logEvent, transaction } from './db.ts';
import type { Db, Order, Part, PartState } from './db.ts';
import { FiberRejected } from './fiber/types.ts';
import type { Fiber } from './fiber/types.ts';
import { activate, advance, failCheckout } from './orders.ts';
import { decryptPreimage } from './secrets.ts';

const LEASE_MS = 60_000;
const ALERT_MARGIN_MS = 30 * 60_000;

export type Context = { db: Db; fiber: Fiber; worker: string; now: () => number };

/** Orders with a running clock, or with decisions still to carry out on Fiber. */
export function pendingOrders(db: Db): string[] {
  return (db.prepare(`SELECT id FROM orders WHERE fiber_mode = 'testnet' AND (state IN ('Holding','Active','Late','ArrivalClaimed')
    OR EXISTS (SELECT 1 FROM parts WHERE order_id = orders.id AND intent IS NOT NULL AND parts.state IN ('open','held')))`)
    .all() as { id: string }[]).map((row) => row.id);
}

/** Only one worker may act on an order. A crashed worker's lease runs out by itself. */
const takeLease = ({ db, worker, now }: Context, id: string) =>
  db.prepare('UPDATE orders SET lease_by = ?, lease_until = ? WHERE id = ? AND (lease_by IS NULL OR lease_by = ? OR lease_until < ?)')
    .run(worker, now() + LEASE_MS, id, worker, now()).changes === 1;

export async function reconcile(context: Context, id: string): Promise<void> {
  if (!takeLease(context, id)) return;
  const { db, now } = context;
  try {
    const order = getOrder(db, id)!;
    if (order.state === 'Holding') await holdParts(context, order);
    transaction(db, () => advance(db, id, now()));
    for (const part of getParts(db, id)) {
      if (!part.intent || (part.state !== 'open' && part.state !== 'held')) continue;
      if (!takeLease(context, id)) return;
      await carryOut(context, part);
    }
    alertIfExpiring(context, id);
  } finally {
    db.prepare('UPDATE orders SET lease_by = NULL, lease_until = 0 WHERE id = ? AND lease_by = ?').run(id, context.worker);
  }
}

async function holdParts(context: Context, order: Order) {
  const { db, fiber, now } = context;
  if (now() >= order.hold_deadline!) return failCheckout(db, order.id, now());
  for (const part of getParts(db, order.id)) {
    if (part.state !== 'open') continue;
    if (!takeLease(context, order.id)) return;
    const hash = part.payment_hash;
    try {
      // Always look before acting: an earlier call may have worked even if its reply was lost.
      if ((await fiber.invoice(hash)) === null) {
        const expirySeconds = Math.ceil((order.hold_expires_at! - now()) / 1000);
        await fiber.createHold({ hash, amount: part.amount, expirySeconds, description: `LateBack part ${part.position + 1}`, asset: order.asset });
      }
      if ((await fiber.payment(hash)) === null) await fiber.pay(hash);
      const [invoice, payment] = [await fiber.invoice(hash), await fiber.payment(hash)];
      if (invoice === 'Received') finish(context, part, 'held', invoice, payment);
      else if (payment === 'failed' || invoice === 'Cancelled' || invoice === 'Expired') return failCheckout(db, order.id, now());
    } catch (error) {
      if (!(error instanceof FiberRejected)) throw error; // outcome unknown: look again next time
      logEvent(db, order.id, 'part_rejected', now(), { position: part.position, message: error.message });
      return failCheckout(db, order.id, now());
    }
  }
  activate(db, order.id, now());
}

async function carryOut(context: Context, part: Part) {
  const { db, fiber, now } = context;
  const hash = part.payment_hash;
  const before = await fiber.invoice(hash);
  try {
    if (part.intent === 'return' && (before === 'Open' || before === 'Received')) await fiber.cancel(hash);
    if (part.intent === 'pay' && before === 'Received') await fiber.settle(hash, decryptPreimage(part.encrypted_preimage));
  } catch (error) {
    if (!(error instanceof FiberRejected)) throw error;
    console.error(`order ${part.order_id} part ${part.position}: ${error.message}`); // the read below shows what happened
  }
  const [invoice, payment] = [await fiber.invoice(hash), await fiber.payment(hash)];

  if (invoice === 'Paid') {
    if (payment === 'pending') return; // wait until both nodes agree it was paid
    if (part.intent === 'return') logEvent(db, part.order_id, 'alert_paid_instead_of_returned', now(), { position: part.position });
    finish(context, part, 'paid', invoice, payment);
  } else if (invoice === null || invoice === 'Cancelled' || invoice === 'Expired') {
    if (payment === 'pending') return; // wait until the customer's node has the money back
    if (part.intent === 'pay') logEvent(db, part.order_id, 'alert_hold_expired_before_payout', now(), { position: part.position });
    finish(context, part, part.state === 'held' ? 'returned' : 'failed', invoice, payment);
  }
}

function finish({ db, now }: Context, part: Part, state: PartState, invoice: string | null, payment: string | null) {
  transaction(db, () => {
    const { changes } = db.prepare('UPDATE parts SET state = ?, invoice_status = ?, payment_status = ? WHERE id = ? AND state = ?')
      .run(state, invoice, payment, part.id, part.state);
    if (changes) logEvent(db, part.order_id, `part_${state}`, now(), { position: part.position });
  });
}

function alertIfExpiring({ db, now }: Context, id: string) {
  const order = getOrder(db, id)!;
  if (!order.hold_expires_at || now() < order.hold_expires_at - ALERT_MARGIN_MS) return;
  if (!getParts(db, id).some((part) => part.state === 'held')) return;
  if (db.prepare(`SELECT 1 FROM events WHERE order_id = ? AND type = 'alert_hold_expiring'`).get(id)) return;
  logEvent(db, id, 'alert_hold_expiring', now());
  console.error(`ALERT: order ${id} still has held parts close to expiry`);
}
