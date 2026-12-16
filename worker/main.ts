import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { config } from '../lib/config.ts';
import { openDb } from '../lib/db.ts';
import { refillCustomer } from '../lib/fiber/refill.ts';
import { RpcFiber } from '../lib/fiber/rpc.ts';
import { pendingOrders, reconcile } from '../lib/reconcile.ts';

void config.secret; // fail at once if setup was skipped
const db = openDb();
const fiber = new RpcFiber(config.customerRpc, config.sellerRpc);
const context = { db, fiber, worker: randomUUID(), now: Date.now };
let running = true;
let nextRefillCheck = 0;
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => { running = false; });

console.log('LateBack worker started (Fiber testnet)');
const busy = new Set<string>();
while (running) {
  // Orders run side by side, so one slow order does not delay another.
  for (const id of pendingOrders(db)) {
    if (busy.has(id)) continue;
    busy.add(id);
    reconcile(context, id)
      .catch((error: Error) => console.error(`order ${id}: ${error.message}; will retry`))
      .finally(() => busy.delete(id));
  }
  if (Date.now() >= nextRefillCheck && !pendingOrders(db).length) {
    nextRefillCheck = Date.now() + 30_000;
    await refillCustomer(config.customerRpc, config.sellerRpc).catch((error: Error) => console.error(`refill: ${error.message}; will retry`));
  }
  await sleep(400);
}
while (busy.size) await sleep(50);
db.close();
