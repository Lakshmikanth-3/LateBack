import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.LATEBACK_SECRET = 'ab'.repeat(32);
const { changeHosted, createHosted } = await import('../lib/hosted.ts');
const orders = await import('../lib/orders.ts');
const { arrivalCode } = await import('../lib/secrets.ts');
type Store = import('../lib/hosted.ts').Store;

const CKB = 100_000_000;
const MIN = 60_000;

async function setup() {
  const rows = new Map<string, { data: string; version: number; seller: string; onTime: boolean | null }>();
  const count = { saves: 0 };
  const store: Store = {
    load: async (id) => { const row = rows.get(id); return row ? { ...row } : null; },
    create: async (id, snapshot) => { rows.set(id, { ...snapshot, version: 1 }); },
    save: async (id, version, snapshot) => {
      if (rows.get(id)!.version !== version) return false;
      count.saves++;
      rows.set(id, { ...snapshot, version: version + 1 });
      return true;
    },
    score: async (seller) => {
      const ended = [...rows.values()].filter((row) => row.seller === seller && row.onTime !== null);
      return { orders: ended.length, onTime: ended.filter((row) => row.onTime).length };
    },
  };
  const clock = { now: 1_800_000_000_000 };
  const { id } = await createHosted(store, (db) => orders.createOrder(db,
    { seller: 'S', unit: 'minute', item: 'Repair', total: 50 * CKB, guarantee: 10 * CKB, promiseMinutes: 30, fast: false }, clock.now));
  const act = <T>(work: (db: Parameters<typeof orders.viewOrder>[0]) => T) => changeHosted(store, id, work, () => clock.now);
  const view = () => act((db) => orders.viewOrder(db, id, 'customer', clock.now));
  await act((db) => orders.startPayment(db, id, clock.now));
  const { state, promisedAt } = await view();
  assert.equal(state, 'Active');
  return { store, clock, id, act, view, count, promised: promisedAt!, code: arrivalCode(id) };
}

test('hosted: money returns with no worker, and reading alone saves nothing', async () => {
  const s = await setup();
  s.clock.now = s.promised + 12 * MIN + 40_000;
  assert.equal((await s.view()).returned / CKB, 6);
  const { saves } = s.count;
  s.clock.now += 1000;
  await s.view();
  assert.equal(s.count.saves, saves);
  await s.act((db) => orders.confirmArrival(db, s.id, s.code, s.clock.now));
  const end = await s.view();
  assert.deepEqual([end.state, end.returned / CKB, end.paid / CKB, end.finished, end.score], ['Delivered', 6, 44, true, { orders: 1, onTime: 0 }]);
});

test('hosted: an order nobody opens for days still ends by the rules', async () => {
  const never = await setup();
  never.clock.now = never.promised + 5 * 24 * 60 * MIN;
  const cancelled = await never.view();
  assert.deepEqual([cancelled.endReason, cancelled.returned / CKB, cancelled.finished], ['cutoff', 50, true]);

  const claimed = await setup();
  claimed.clock.now = claimed.promised + 3 * MIN;
  await claimed.act((db) => orders.claimArrival(db, claimed.id, null, claimed.clock.now));
  claimed.clock.now += 5 * 24 * 60 * MIN;
  const settled = await claimed.view();
  assert.deepEqual([settled.state, settled.returned / CKB, settled.paid / CKB, settled.finished], ['Delivered', 1.5, 48.5, true]);
});

test('hosted: two requests at once both count, and wrong codes are remembered', async () => {
  const s = await setup();
  await Promise.allSettled(Array.from({ length: 4 }, () => s.act((db) => orders.confirmArrival(db, s.id, 'WRONG', s.clock.now))));
  await assert.rejects(s.act((db) => orders.confirmArrival(db, s.id, 'WRONG', s.clock.now)), /Tries left: 5/);
});
