import { config } from './config.ts';
import { getOrder, getParts, logEvent, transaction } from './db.ts';
import type { Db, Order } from './db.ts';
import { ASSETS, SHANNONS, splitGuarantee } from './money.ts';
import type { Asset } from './money.ts';
import { ANSWER_MINUTES, CUTOFF_MINUTES, MAX_PROMISE, PIECES, UNIT_MS, judge, lateMinutes } from './rules.ts';
import type { Unit } from './rules.ts';
import { arrivalCode, newOrderId, newPreimage, roleToken, same } from './secrets.ts';
import type { Role } from './secrets.ts';

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const HOLD_TIMEOUT_MS = 90_000;
const EXPIRY_MARGIN_MS = 2 * 60 * 60_000;
const MAX_CODE_ATTEMPTS = 10;
const MAX_CLAIMS = 3;
const RUNNING = ['Active', 'Late', 'ArrivalClaimed'];

/** `promiseMinutes` is counted in `unit`s, so it means hours when the unit is hours. */
export type NewOrder = { seller: string; unit: Unit; asset?: Asset; item: string; total: number; guarantee: number; promiseMinutes: number; fast: boolean };

export function createOrder(db: Db, input: NewOrder, now = Date.now()) {
  const item = typeof input.item === 'string' ? input.item.trim() : '';
  if (!item || item.length > 80) throw new ApiError(400, 'Enter what you are promising, up to 80 characters.');
  const seller = typeof input.seller === 'string' ? input.seller.trim() : '';
  if (!seller || seller.length > 60) throw new ApiError(400, 'Enter your business name, up to 60 characters.');
  if (input.unit !== 'minute' && input.unit !== 'hour') throw new ApiError(400, 'Choose minutes or hours.');
  const asset = input.asset ?? 'CKB';
  if (!ASSETS.includes(asset)) throw new ApiError(400, 'Choose CKB or RUSD.');
  if (!Number.isSafeInteger(input.total) || input.total <= 0) throw new ApiError(400, 'Enter a valid price.');
  if (input.total > config.maxPriceCkb * SHANNONS) throw new ApiError(400, `The price can be at most ${config.maxPriceCkb} ${asset}.`);
  if (!Number.isSafeInteger(input.guarantee) || input.guarantee < PIECES) throw new ApiError(400, 'Enter a valid late guarantee.');
  if (input.guarantee >= input.total) throw new ApiError(400, 'The late guarantee must be less than the price.');
  if (!Number.isSafeInteger(input.promiseMinutes) || input.promiseMinutes < 1 || input.promiseMinutes > MAX_PROMISE[input.unit]) {
    throw new ApiError(400, `The promised time must be between 1 and ${MAX_PROMISE[input.unit]} ${input.unit}s.`);
  }
  const id = newOrderId();
  transaction(db, () => {
    db.prepare(`INSERT INTO orders (id, seller, unit, asset, item, total, guarantee, promise_minutes, minute_ms, fiber_mode, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, seller, input.unit, asset, item, input.total, input.guarantee, input.promiseMinutes, input.fast ? config.fastMinuteMs : UNIT_MS[input.unit], 'testnet', now);
    const amounts = [input.total - input.guarantee, ...splitGuarantee(input.guarantee, PIECES)];
    const insert = db.prepare('INSERT INTO parts (order_id, type, position, amount, payment_hash, encrypted_preimage) VALUES (?, ?, ?, ?, ?, ?)');
    amounts.forEach((amount, position) => {
      const { hash, encrypted } = newPreimage();
      insert.run(id, position === 0 ? 'main' : 'late', position, amount, hash, encrypted);
    });
    logEvent(db, id, 'created', now);
  });
  return { id, links: links(id) };
}

const links = (id: string) => ({
  seller: `/seller/${id}#${roleToken(id, 'seller')}`,
  customer: `/order/${id}#${roleToken(id, 'customer')}`,
  staff: `/staff/${id}#${roleToken(id, 'staff')}`,
});

export function authorize(id: string, token: string): Role {
  for (const role of ['seller', 'customer', 'staff'] as const) if (same(token, roleToken(id, role))) return role;
  throw new ApiError(404, 'This link is not valid.');
}

function load(db: Db, id: string): Order {
  const order = getOrder(db, id);
  if (!order) throw new ApiError(404, 'This link is not valid.');
  return order;
}

// ---------------------------------------------------------------- decisions
// These run inside a transaction and only record decisions (parts.intent).
// The worker carries them out on Fiber afterwards. A decision is never changed.

const returnPieces = (db: Db, id: string, count: number) =>
  db.prepare(`UPDATE parts SET intent = 'return' WHERE order_id = ? AND intent IS NULL AND type = 'late' AND position <= ?`).run(id, count);
const decideRest = (db: Db, id: string, intent: 'return' | 'pay') =>
  db.prepare('UPDATE parts SET intent = ? WHERE order_id = ? AND intent IS NULL').run(intent, id);

function deliver(db: Db, order: Order, arrivalAt: number, method: 'code' | 'customer' | 'staff', now: number) {
  returnPieces(db, order.id, lateMinutes(order.promised_at!, arrivalAt, order.minute_ms));
  decideRest(db, order.id, 'pay');
  db.prepare(`UPDATE orders SET state = 'Delivered', arrival_at = ?, arrival_method = ?, claim_location = NULL WHERE id = ?`)
    .run(arrivalAt, method, order.id);
  logEvent(db, order.id, 'delivered', now, { method });
}

function cancelAll(db: Db, order: Order, reason: 'cutoff' | 'seller' | 'payment_failed', now: number) {
  decideRest(db, order.id, 'return');
  db.prepare(`UPDATE orders SET state = 'Cancelled', end_reason = ?, claim_location = NULL WHERE id = ?`).run(reason, order.id);
  logEvent(db, order.id, 'cancelled', now, { reason });
}

/** Bring one order up to date. Must be called inside a transaction. */
export function advance(db: Db, id: string, at: number): { order: Order; now: number } {
  const order = load(db, id);
  const now = Math.max(at, order.clock_at); // the clock never runs backwards
  if (!RUNNING.includes(order.state)) return { order, now };
  const claimed = order.state === 'ArrivalClaimed';
  const verdict = judge({
    promisedAt: order.promised_at!, cutoffAt: order.cutoff_at!, minuteMs: order.minute_ms,
    claimAt: claimed ? order.claim_at : null, answerBy: claimed ? order.answer_by : null,
  }, now);
  db.prepare('UPDATE orders SET clock_at = ? WHERE id = ?').run(now, id);
  if (verdict.kind === 'delivered') deliver(db, order, verdict.arrivalAt, 'staff', now);
  else if (verdict.kind === 'cutoff') cancelAll(db, order, 'cutoff', now);
  else {
    returnPieces(db, id, verdict.pieces);
    if (verdict.kind === 'running' && verdict.late && order.state === 'Active') {
      db.prepare(`UPDATE orders SET state = 'Late' WHERE id = ?`).run(id);
      logEvent(db, id, 'late', now);
    }
  }
  return { order: load(db, id), now };
}

/** Bring the order up to date, then apply one action to it, all in one transaction. */
const change = (db: Db, id: string, at: number, action: (order: Order, now: number) => void) =>
  transaction(db, () => {
    const { order, now } = advance(db, id, at);
    action(order, now);
  });

// ---------------------------------------------------------------- actions

export function startPayment(db: Db, id: string, at = Date.now()) {
  change(db, id, at, (order, now) => {
    if (order.state !== 'Created') return; // a repeated tap changes nothing
    const { open, long } = db.prepare(`SELECT COUNT(*) AS open, COUNT(*) FILTER (WHERE minute_ms >= 60000) AS long FROM orders WHERE state IN ('Holding','Active','Late','ArrivalClaimed')
      OR EXISTS (SELECT 1 FROM parts WHERE order_id = orders.id AND intent IS NOT NULL AND parts.state IN ('open','held'))`).get() as { open: number; long: number };
    if (open >= config.maxOpenOrders) throw new ApiError(503, 'Too many orders are open right now, so nothing was charged. Try again in a few minutes.');
    if (order.minute_ms >= 60_000 && long >= config.maxLongOrders) {
      throw new ApiError(503, 'The test wallet is already holding money for other real-time orders, so nothing was charged. Create this order again with "Fast demo" on.');
    }
    const longest = (order.promise_minutes + CUTOFF_MINUTES + ANSWER_MINUTES) * order.minute_ms;
    db.prepare(`UPDATE orders SET state = 'Holding', hold_deadline = ?, hold_expires_at = ? WHERE id = ?`)
      .run(now + HOLD_TIMEOUT_MS, now + HOLD_TIMEOUT_MS + longest + EXPIRY_MARGIN_MS, id);
    logEvent(db, id, 'payment_started', now);
  });
}

/** Called by the worker once Fiber reports every part as held. This is when the clock starts. */
export function activate(db: Db, id: string, now: number) {
  transaction(db, () => {
    const order = load(db, id);
    const { missing } = db.prepare(`SELECT COUNT(*) AS missing FROM parts WHERE order_id = ? AND state != 'held'`).get(id) as { missing: number };
    if (order.state !== 'Holding' || missing) return;
    const promisedAt = now + order.promise_minutes * order.minute_ms;
    db.prepare(`UPDATE orders SET state = 'Active', promised_at = ?, cutoff_at = ?, clock_at = ? WHERE id = ?`)
      .run(promisedAt, promisedAt + CUTOFF_MINUTES * order.minute_ms, now, id);
    logEvent(db, id, 'all_parts_held', now);
  });
}

export function failCheckout(db: Db, id: string, now: number) {
  transaction(db, () => {
    const order = load(db, id);
    if (order.state === 'Holding') cancelAll(db, order, 'payment_failed', now);
  });
}

export function confirmArrival(db: Db, id: string, code: unknown, at = Date.now()) {
  let triesLeft: number | null = null; // reported after the commit, so the wrong try is counted
  change(db, id, at, (order, now) => {
    const matches = same(String(code).toUpperCase().replace(/[^A-Z0-9]/g, ''), arrivalCode(id));
    if (order.state === 'Delivered' && matches) return; // a second scan changes nothing
    if (!RUNNING.includes(order.state)) throw new ApiError(409, 'This order is not running.');
    if (order.code_attempts >= MAX_CODE_ATTEMPTS) throw new ApiError(429, 'Too many wrong codes. Use "It\'s done, but no code" instead.');
    if (!matches) {
      db.prepare('UPDATE orders SET code_attempts = code_attempts + 1 WHERE id = ?').run(id);
      triesLeft = MAX_CODE_ATTEMPTS - order.code_attempts - 1;
      return;
    }
    // Showing the code after "It's done" agrees with the saved time.
    deliver(db, order, order.state === 'ArrivalClaimed' ? order.claim_at! : now, 'code', now);
  });
  if (triesLeft !== null) throw new ApiError(400, `That code is not right. Tries left: ${triesLeft}.`);
}

export function claimArrival(db: Db, id: string, location: unknown, at = Date.now()) {
  change(db, id, at, (order, now) => {
    if (order.state === 'ArrivalClaimed') return;
    if (order.state !== 'Active' && order.state !== 'Late') throw new ApiError(409, 'This order is not running.');
    if (order.claims >= MAX_CLAIMS) throw new ApiError(429, 'The customer has said "Not yet" 3 times. Ask them for the code.');
    const { lat, lon } = (location ?? {}) as { lat?: unknown; lon?: unknown };
    const place = typeof lat === 'number' && typeof lon === 'number' && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
      ? JSON.stringify({ lat, lon }) : null;
    db.prepare(`UPDATE orders SET state = 'ArrivalClaimed', claim_at = ?, answer_by = ?, claims = claims + 1, claim_location = ? WHERE id = ?`)
      .run(now, now + ANSWER_MINUTES * order.minute_ms, place, id);
    logEvent(db, id, 'arrival_claimed', now);
  });
}

export function respondToClaim(db: Db, id: string, here: boolean, at = Date.now()) {
  change(db, id, at, (order, now) => {
    if (order.state !== 'ArrivalClaimed') throw new ApiError(409, 'There is nothing to answer right now.');
    if (here) return deliver(db, order, order.claim_at!, 'customer', now);
    db.prepare(`UPDATE orders SET state = ?, claim_at = NULL, answer_by = NULL, claim_location = NULL WHERE id = ?`)
      .run(now > order.promised_at! ? 'Late' : 'Active', id);
    logEvent(db, id, 'arrival_disputed', now);
    advance(db, id, now); // returns the minutes missed during the pause
  });
}

export function cancelBySeller(db: Db, id: string, at = Date.now()) {
  change(db, id, at, (order, now) => {
    if (order.state === 'Cancelled') return;
    if (order.state !== 'Active' && order.state !== 'Late') throw new ApiError(409, 'This order cannot be cancelled now.');
    cancelAll(db, order, 'seller', now);
  });
}

// ---------------------------------------------------------------- views

const sum = (parts: { amount: number }[]) => parts.reduce((total, part) => total + part.amount, 0);

export function viewOrder(db: Db, id: string, role: Role, now = Date.now()) {
  const order = load(db, id);
  const parts = getParts(db, id);
  const claimed = order.state === 'ArrivalClaimed';
  const clockStopsAt = order.arrival_at ?? (claimed ? order.claim_at! : order.state === 'Cancelled' ? order.clock_at : now);
  return {
    id, role, now, item: order.item, seller: order.seller, unit: order.unit, asset: order.asset, state: order.state, endReason: order.end_reason,
    total: order.total, guarantee: order.guarantee, promiseMinutes: order.promise_minutes, minuteMs: order.minute_ms,
    fast: order.minute_ms !== UNIT_MS[order.unit],
    promisedAt: order.promised_at, cutoffAt: order.cutoff_at, arrivalAt: order.arrival_at, arrivalMethod: order.arrival_method,
    answerBy: claimed ? order.answer_by : null,
    claimLocation: role === 'customer' && order.claim_location ? (JSON.parse(order.claim_location) as { lat: number; lon: number }) : null,
    lateMinutes: order.promised_at === null ? 0 : lateMinutes(order.promised_at, clockStopsAt, order.minute_ms),
    heldParts: parts.filter((part) => part.state === 'held').length, partCount: parts.length,
    pieces: parts.filter((part) => part.type === 'late').map((part) => ({ state: part.state, leaving: part.intent === 'return' })),
    returned: sum(parts.filter((part) => part.state === 'returned')),
    paid: sum(parts.filter((part) => part.state === 'paid')),
    finished: parts.every((part) => ['returned', 'paid', 'failed'].includes(part.state)),
    code: role === 'customer' && RUNNING.includes(order.state) ? arrivalCode(id) : null,
    links: role === 'seller' ? links(id) : null,
    score: onTimeScore(db, order.seller),
  };
}
export type OrderView = ReturnType<typeof viewOrder>;

export function receipt(db: Db, id: string, role: Role, now = Date.now()) {
  const view = viewOrder(db, id, role, now);
  if (view.state !== 'Delivered' && view.state !== 'Cancelled') throw new ApiError(409, 'The receipt is ready when the order ends.');
  return {
    ...view,
    parts: getParts(db, id).map((part) => ({
      type: part.type, position: part.position, amount: part.amount, state: part.state,
      hash: part.payment_hash, invoiceStatus: part.invoice_status, paymentStatus: part.payment_status,
    })),
  };
}
export type Receipt = ReturnType<typeof receipt>;

/** This seller's finished orders. Cancelling after the promised time counts as missed. */
export function onTimeScore(db: Db, seller: string) {
  return { ...db.prepare(`SELECT COUNT(*) AS orders, COALESCE(SUM(state = 'Delivered' AND arrival_at < promised_at + minute_ms), 0) AS onTime
    FROM orders WHERE fiber_mode = 'testnet' AND seller = ? AND item NOT LIKE 'Test:%' AND (state = 'Delivered' OR (state = 'Cancelled' AND clock_at > promised_at))`)
    .get(seller) } as { orders: number; onTime: number };
}
