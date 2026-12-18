// Runs an on-time order, a late order and a 7-day promise through the running app. Checks the real channel balances too.
import { setTimeout as sleep } from 'node:timers/promises';
import { config } from '../lib/config.ts';
import { rpc } from '../lib/fiber/rpc.ts';
import { SHANNONS, formatCkb } from '../lib/money.ts';
import type { Asset } from '../lib/money.ts';
import { assetOf } from '../lib/fiber/assets.ts';
import type { OrderView } from '../lib/orders.ts';
import type { Unit } from '../lib/rules.ts';
import { TEST_SELLER } from '../lib/stats.ts';

const base = process.env.LATEBACK_URL ?? 'http://localhost:3000';
/** npm run e2e -- RUSD runs the same orders in the stablecoin. */
const asset = (process.argv[2]?.toUpperCase() ?? 'CKB') as Asset;
const check = (ok: boolean, what: string) => { if (!ok) throw new Error(`FAILED: ${what}`); console.log(`  ok: ${what}`); };

async function call<T>(path: string, link: string, body?: object): Promise<T> {
  const response = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${link.split('#')[1]}` }, body: body && JSON.stringify(body) });
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(`${path}: ${data.error}`);
  return data;
}

/** The seller's side of the channel, once nothing is in flight. */
async function sellerBalance(): Promise<bigint> {
  const { pubkey } = await rpc<{ pubkey: string }>(config.customerRpc, 'node_info');
  for (let i = 0; i < 60; i++) {
    const { channels } = await rpc<{ channels: { state: { state_name: string }; local_balance: string; offered_tlc_balance: string; received_tlc_balance: string; funding_udt_type_script: { args: string } | null }[] }>(config.sellerRpc, 'list_channels', [{ pubkey }]);
    const channel = channels.find((each) => each.state.state_name === 'ChannelReady' && assetOf(each.funding_udt_type_script) === asset);
    if (!channel) throw new Error(`No open ${asset} channel. Run "npm run fiber -- ${asset === 'CKB' ? 'channel' : 'channel-rusd 500'}" first.`);
    // Not pending_tlcs: the node lists finished payments there until the channel is next used.
    if (!BigInt(channel.offered_tlc_balance) && !BigInt(channel.received_tlc_balance)) return BigInt(channel.local_balance);
    await sleep(1000);
  }
  throw new Error('Cannot check balances: money is still held for another order. Finish any open orders, then run this again.');
}

async function order(name: string, promiseMinutes: number, arriveWhen: (view: OrderView) => boolean, time: { unit: Unit; fast: boolean } = { unit: 'minute', fast: true }) {
  console.log(`${name} (${asset})`);
  const before = await sellerBalance();
  const { id, links } = await call<{ id: string; links: Record<'customer' | 'staff' | 'seller', string> }>('/api/orders', '#',
    { seller: TEST_SELLER, item: `Test: ${name}`, total: 10 * SHANNONS, guarantee: 2 * SHANNONS, promiseMinutes, asset, ...time });
  const until = async (done: (view: OrderView) => boolean) => {
    for (let i = 0; i < 900; i++) {
      const view = await call<OrderView>(`/api/orders/${id}`, links.customer);
      if (done(view)) return view;
      if (view.state === 'Cancelled') throw new Error(`Order was cancelled: ${view.endReason}. See the worker's output.`);
      await sleep(200);
    }
    throw new Error('Timed out. Is the worker running?');
  };
  await call(`/api/orders/${id}/pay`, links.customer, {});
  const { code } = await until((view) => view.state !== 'Created' && view.state !== 'Holding' && arriveWhen(view));
  await call(`/api/orders/${id}/confirm`, links.staff, { code });
  const end = await until((view) => view.finished);
  check(end.returned + end.paid === end.total, `${formatCkb(end.returned, asset)} returned + ${formatCkb(end.paid, asset)} paid = ${formatCkb(end.total, asset)}`);
  check(end.returned === Math.min(20, end.lateMinutes) * SHANNONS / 10, `${end.lateMinutes} late ${end.unit}s returned the right amount`);
  check((await sellerBalance()) - before === BigInt(end.paid), 'seller channel balance rose by exactly the amount paid');
  console.log(`  receipt: ${base}/receipt/${id}#${links.customer.split('#')[1]}`);
}

await order('On-time order', 10, () => true);
await order('Late order', 1, (view) => view.lateMinutes >= 5);
// The longest hold LateBack asks Fiber for. It is confirmed straight away, so nothing waits a week.
await order('Promise 168 hours ahead', 168, () => true, { unit: 'hour', fast: false });
console.log('All 3 orders passed.');
