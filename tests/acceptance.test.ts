import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

process.env.LATEBACK_SECRET = 'ab'.repeat(32);
const { openDb, getOrder, getParts } = await import('../lib/db.ts');
const { FakeFiber } = await import('./fake-fiber.ts');
const { FiberRejected } = await import('../lib/fiber/types.ts');
const { pendingOrders, reconcile } = await import('../lib/reconcile.ts');
const orders = await import('../lib/orders.ts');
const { arrivalCode } = await import('../lib/secrets.ts');
const { parseCkb, formatCkb, splitGuarantee } = await import('../lib/money.ts');

const MIN = 60_000;
const CKB = 100_000_000;

function setup(sabotage: (fiber: InstanceType<typeof FakeFiber>) => void = () => {}) {
  const db = openDb(':memory:');
  const clock = { now: 1_800_000_000_000 };
  const fiber = new FakeFiber(db, () => clock.now);
  sabotage(fiber);
  const { id } = orders.createOrder(db, { seller: 'Test Repairs', unit: 'minute', item: 'Boiler repair', total: 500 * CKB / 10, guarantee: 100 * CKB / 10, promiseMinutes: 30, fast: false }, clock.now);
  const context = (worker = 'w1') => ({ db, fiber, worker, now: () => clock.now });
  const tick = async (worker?: string) => { for (const each of pendingOrders(db)) await reconcile(context(worker), each); };
  const start = async () => {
    orders.startPayment(db, id, clock.now);
    await tick();
    assert.equal(getOrder(db, id)!.state, 'Active');
    return getOrder(db, id)!.promised_at!;
  };
  const totals = () => {
    const parts = getParts(db, id);
    const add = (state: string) => parts.filter((p) => p.state === state).reduce((t, p) => t + p.amount, 0);
    return { returned: add('returned') / CKB, paid: add('paid') / CKB, failed: add('failed') / CKB, held: add('held') / CKB, count: (s: string) => parts.filter((p) => p.state === s).length };
  };
  /** Ended: every part is paid or returned, the totals add up, and the "nodes" agree with the database. */
  const settled = async (returned: number) => {
    const t = totals();
    assert.deepEqual([t.returned, t.paid], [returned, 50 - returned]);
    for (const part of getParts(db, id)) {
      assert.equal(await fiber.invoice(part.payment_hash), part.state === 'paid' ? 'Paid' : 'Cancelled');
      assert.equal(await fiber.payment(part.payment_hash), part.state === 'paid' ? 'succeeded' : 'failed');
    }
    assert.deepEqual(pendingOrders(db), []);
  };
  return { db, clock, fiber, id, tick, start, totals, settled, code: arrivalCode(id) };
}

test('T1 arrive early: seller gets 100%', async () => {
  const s = setup();
  s.clock.now = (await s.start()) - 5 * MIN;
  orders.confirmArrival(s.db, s.id, s.code, s.clock.now);
  await s.tick();
  await s.settled(0);
});

test('T2 arrive 12 full minutes late (8:12:40): 12 pieces returned', async () => {
  const s = setup();
  s.clock.now = (await s.start()) + 12 * MIN + 40_000;
  orders.confirmArrival(s.db, s.id, s.code, s.clock.now);
  await s.tick();
  await s.settled(6);
  assert.equal(s.totals().count('paid'), 9);
});

test('T3 arrive 30 minutes late: only the guarantee is returned', async () => {
  const s = setup();
  s.clock.now = (await s.start()) + 30 * MIN;
  orders.confirmArrival(s.db, s.id, s.code, s.clock.now);
  await s.tick();
  await s.settled(10);
});

test('arriving exactly at the cutoff still counts; one ms later does not', async () => {
  const s = setup();
  s.clock.now = (await s.start()) + 60 * MIN;
  orders.confirmArrival(s.db, s.id, s.code, s.clock.now);
  await s.tick();
  await s.settled(10);
  const late = setup();
  late.clock.now = (await late.start()) + 60 * MIN + 1;
  assert.throws(() => orders.confirmArrival(late.db, late.id, late.code, late.clock.now), /not running/);
});

test('T4 never arrive: everything returned at the cutoff', async () => {
  const s = setup();
  const promised = await s.start();
  for (let m = 1; m <= 61; m++) { s.clock.now = promised + m * MIN; await s.tick(); }
  assert.equal(getOrder(s.db, s.id)!.end_reason, 'cutoff');
  await s.settled(50);
});

test('T5 one part fails at checkout: all cancelled, clock never starts', async () => {
  let calls = 0;
  const s = setup((fiber) => {
    const pay = fiber.pay.bind(fiber);
    fiber.pay = async (hash) => { if (++calls === 8) throw new FiberRejected('no route'); return pay(hash); };
  });
  orders.startPayment(s.db, s.id, s.clock.now);
  await s.tick();
  const order = getOrder(s.db, s.id)!;
  assert.deepEqual([order.state, order.promised_at], ['Cancelled', null]);
  const t = s.totals();
  assert.deepEqual([t.count('returned'), t.count('failed'), t.count('paid'), t.count('held')], [7, 14, 0, 0]);
  for (const part of getParts(s.db, s.id)) assert.notEqual(await s.fiber.invoice(part.payment_hash), 'Received');
});

test('T5b a part that never arrives is cancelled at the hold deadline', async () => {
  const s = setup((fiber) => { fiber.pay = async () => { throw new Error('timeout'); }; });
  orders.startPayment(s.db, s.id, s.clock.now);
  await assert.rejects(s.tick(), /timeout/);
  assert.equal(getOrder(s.db, s.id)!.state, 'Holding');
  s.clock.now += 91_000;
  await s.tick();
  assert.equal(getOrder(s.db, s.id)!.state, 'Cancelled');
  assert.equal(s.totals().count('failed'), 21);
});

test('T6 worker down while late: catches up, and lost replies are not processed twice', async () => {
  const cancels: string[] = [];
  const s = setup((fiber) => {
    const cancel = fiber.cancel.bind(fiber);
    fiber.cancel = async (hash) => {
      cancels.push(hash);
      await cancel(hash);
      if (cancels.length === 3) throw new Error('reply lost'); // it worked, but the worker dies before knowing
    };
  });
  const promised = await s.start();
  s.clock.now = promised + 2 * MIN; await s.tick('old');
  assert.equal(s.totals().count('returned'), 2);
  s.clock.now = promised + 9 * MIN;
  await assert.rejects(s.tick('old'), /reply lost/);
  await s.tick('new');
  assert.equal(s.totals().count('returned'), 9);
  assert.equal(new Set(cancels).size, cancels.length, 'no piece was cancelled twice');
});

test('a second worker cannot touch an order that is being processed', async () => {
  const s = setup();
  s.clock.now = (await s.start()) + 3 * MIN;
  s.db.prepare('UPDATE orders SET lease_by = ?, lease_until = ?').run('other', s.clock.now + 1000);
  await s.tick();
  assert.equal(s.totals().count('returned'), 0);
  s.clock.now += 1001; // the other worker crashed
  await s.tick();
  assert.equal(s.totals().count('returned'), 3);
});

test('T7 scanning twice changes nothing; wrong codes are limited', async () => {
  const s = setup();
  const promised = await s.start();
  s.clock.now = promised + 4 * MIN;
  orders.confirmArrival(s.db, s.id, s.code, s.clock.now);
  await s.tick();
  const before = JSON.stringify([getOrder(s.db, s.id), getParts(s.db, s.id)]);
  s.clock.now = promised + 10 * MIN;
  orders.confirmArrival(s.db, s.id, s.code, s.clock.now);
  await s.tick();
  assert.equal(JSON.stringify([getOrder(s.db, s.id), getParts(s.db, s.id)]), before);

  const guess = setup();
  await guess.start();
  for (let i = 0; i < 10; i++) assert.throws(() => orders.confirmArrival(guess.db, guess.id, 'WRONG', guess.clock.now), /not right/);
  assert.throws(() => orders.confirmArrival(guess.db, guess.id, guess.code, guess.clock.now), /Too many/);
});

test('T8 staff claims, customer disputes: clock resumes and missed pieces return', async () => {
  const s = setup();
  const promised = await s.start();
  s.clock.now = promised + 3 * MIN; await s.tick();
  orders.claimArrival(s.db, s.id, { lat: 13, lon: 80 }, s.clock.now);
  s.clock.now = promised + 7 * MIN; await s.tick();
  assert.equal(s.totals().count('returned'), 3, 'paused');
  orders.respondToClaim(s.db, s.id, false, s.clock.now);
  await s.tick();
  assert.equal(s.totals().count('returned'), 7);
  assert.equal(getOrder(s.db, s.id)!.claim_location, null, 'location deleted');
  orders.confirmArrival(s.db, s.id, s.code, s.clock.now);
  await s.tick();
  await s.settled(3.5);
});

test('staff claim: "yes" and silence both use the saved time, even across the cutoff', async () => {
  for (const answer of [true, null]) {
    const s = setup();
    const promised = await s.start();
    s.clock.now = promised + 58 * MIN;
    orders.claimArrival(s.db, s.id, null, s.clock.now);
    s.clock.now += answer ? 4 * MIN : 5 * MIN;
    if (answer) orders.respondToClaim(s.db, s.id, true, s.clock.now);
    await s.tick();
    const order = getOrder(s.db, s.id)!;
    assert.deepEqual([order.arrival_at, order.arrival_method], [promised + 58 * MIN, answer ? 'customer' : 'staff']);
    await s.settled(10);
  }
});

test('T9 scan as a minute ends: each part is paid or returned, never both', async () => {
  for (const offset of [-1, 0, 1]) {
    let scan = () => {};
    const s = setup((fiber) => {
      const cancel = fiber.cancel.bind(fiber);
      fiber.cancel = async (hash) => { scan(); return cancel(hash); }; // scan lands in the middle of the worker's cancel
    });
    const promised = await s.start();
    s.clock.now = promised + 5 * MIN + offset;
    scan = () => orders.confirmArrival(s.db, s.id, s.code, s.clock.now);
    await s.tick();
    await s.tick();
    await s.settled(offset < 0 ? 2 : 2.5);
  }
});

test('a decision can never be reversed', async () => {
  const s = setup();
  s.clock.now = (await s.start()) + MIN;
  await s.tick();
  assert.throws(() => s.db.exec(`UPDATE parts SET intent = 'pay' WHERE position = 1`), /intent is final/);
});

test('seller cancels: everything returns', async () => {
  const s = setup();
  await s.start();
  orders.cancelBySeller(s.db, s.id, s.clock.now);
  await s.tick();
  await s.settled(50);
});

test('outage past the hold expiry: money is with the customer and an alert is logged', async () => {
  const s = setup();
  s.clock.now = (await s.start()) + MIN;
  orders.confirmArrival(s.db, s.id, s.code, s.clock.now);
  s.clock.now += 24 * 60 * MIN;
  await s.tick();
  assert.equal(s.totals().returned, 50);
  assert.ok(s.db.prepare(`SELECT 1 FROM events WHERE type = 'alert_hold_expired_before_payout'`).get());
});

test('views never leak secrets, and only the customer sees the code', async () => {
  const s = setup();
  await s.start();
  for (const role of ['seller', 'customer', 'staff'] as const) {
    const text = JSON.stringify(orders.viewOrder(s.db, s.id, role, s.clock.now));
    assert.equal(text.includes(s.code), role === 'customer');
    for (const part of getParts(s.db, s.id)) assert.ok(!text.includes(part.encrypted_preimage));
  }
});

test('a promise in hours returns one piece per hour', async () => {
  const s = setup();
  const { id } = orders.createOrder(s.db, { seller: 'Test Tailor', unit: 'hour', item: 'Suit', total: 50 * CKB, guarantee: 10 * CKB, promiseMinutes: 72, fast: false }, s.clock.now);
  orders.startPayment(s.db, id, s.clock.now);
  await s.tick();
  const promised = getOrder(s.db, id)!.promised_at!;
  assert.equal(promised - s.clock.now, 72 * 60 * MIN);
  s.clock.now = promised + 3 * 60 * MIN + 59 * MIN;
  orders.confirmArrival(s.db, id, arrivalCode(id), s.clock.now);
  await s.tick();
  const view = orders.viewOrder(s.db, id, 'customer', s.clock.now);
  assert.deepEqual([view.lateMinutes, view.returned / CKB, view.paid / CKB, view.finished], [3, 1.5, 48.5, true]);
  assert.throws(() => orders.createOrder(s.db, { seller: 'T', unit: 'hour', item: 'Suit', total: 50 * CKB, guarantee: 10 * CKB, promiseMinutes: 169, fast: false }), /168 hours/);
});

test('a stablecoin order holds every part in RUSD and shows RUSD', async () => {
  const s = setup();
  const coins: (string | undefined)[] = [];
  const createHold = s.fiber.createHold.bind(s.fiber);
  s.fiber.createHold = (hold) => { coins.push(hold.asset); return createHold(hold); };
  const { id } = orders.createOrder(s.db, { seller: 'Test Shop', unit: 'minute', asset: 'RUSD', item: 'Parcel', total: 50 * CKB, guarantee: 10 * CKB, promiseMinutes: 30, fast: false }, s.clock.now);
  orders.startPayment(s.db, id, s.clock.now);
  await s.tick();
  assert.equal(coins.length, 21);
  assert.ok(coins.every((coin) => coin === 'RUSD'));
  assert.equal(orders.viewOrder(s.db, id, 'customer', s.clock.now).asset, 'RUSD');
  assert.equal(formatCkb(12.5 * CKB, 'RUSD'), '12.5 RUSD');
  assert.throws(() => orders.createOrder(s.db, { seller: 'T', unit: 'minute', asset: 'USD' as 'RUSD', item: 'X', total: 50 * CKB, guarantee: 10 * CKB, promiseMinutes: 5, fast: false }), /CKB or RUSD/);
});

test('the live network and seller pages count finished orders, without exposing order links', async () => {
  const s = setup();
  const { networkStats, sellerProfile } = await import('../lib/stats.ts');
  const promised = await s.start();
  s.clock.now = promised + 3 * MIN + 1;
  const { id } = s.db.prepare('SELECT id FROM orders').get() as { id: string };
  orders.confirmArrival(s.db, id, arrivalCode(id), s.clock.now);
  await s.tick();
  const stats = networkStats(s.db);
  assert.equal(stats.finishedOrders, 1);
  assert.equal(stats.heldParts, 0);
  assert.equal(stats.recent[0].late, 3);
  assert.equal(stats.recent[0].returned + stats.recent[0].paid, 50 * CKB);
  assert.ok(!JSON.stringify(stats).includes(id));
  const profile = sellerProfile(s.db, 'Test Repairs');
  assert.deepEqual([profile.finished, profile.onTime, profile.late, profile.missed], [1, 0, 1, 0]);
  assert.equal(sellerProfile(s.db, 'Nobody').finished, 0);
});

test('a database from the first release is upgraded, and its orders still read correctly', () => {
  const db = openDb(':memory:');
  const path = join(mkdtempSync(join(tmpdir(), 'lateback-')), 'old.db');
  const old = new DatabaseSync(path);
  const { sql } = db.prepare(`SELECT sql FROM sqlite_master WHERE name = 'orders'`).get() as { sql: string };
  old.exec(sql.replace(/,\s*seller TEXT[\s\S]*$/, ') STRICT'));
  old.exec(`INSERT INTO orders (id, item, total, guarantee, promise_minutes, minute_ms, fiber_mode, end_reason, arrival_method, created_at)
    VALUES ('a', 'Old', 100, 20, 5, 60000, 'testnet', 'restaurant', 'rider', 1)`);
  old.close();
  const order = getOrder(openDb(path), 'a')!;
  assert.deepEqual([order.unit, order.seller, order.end_reason, order.arrival_method], ['minute', 'Sample Kitchen', 'seller', 'staff']);
});

test('only 2 real-time orders can hold money at once, and fast ones still fit', () => {
  const db = openDb(':memory:');
  const make = (fast: boolean) => orders.createOrder(db, { seller: 'S', unit: 'hour', item: 'Suit', total: 50 * CKB, guarantee: 10 * CKB, promiseMinutes: 72, fast }).id;
  orders.startPayment(db, make(false));
  orders.startPayment(db, make(false));
  assert.throws(() => orders.startPayment(db, make(false)), /Fast demo/);
  orders.startPayment(db, make(true));
});

test('money is exact', () => {
  assert.equal(parseCkb('0.1'), 10_000_000);
  assert.equal(parseCkb('1.123456789'), null);
  assert.equal(parseCkb('-1'), null);
  assert.equal(formatCkb(1_050_000_000), '10.5 CKB');
  assert.equal(splitGuarantee(1_000_000_007, 20).reduce((a, b) => a + b), 1_000_000_007);
});
