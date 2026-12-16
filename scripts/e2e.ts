// Runs one on-time and one late order through the running app. On testnet, also checks real channel balances.
import { setTimeout as sleep } from 'node:timers/promises';
import { config } from '../lib/config.ts';
import { rpc } from '../lib/fiber/rpc.ts';
import { SHANNONS, formatCkb } from '../lib/money.ts';
import type { OrderView } from '../lib/orders.ts';

const base = process.env.LATEBACK_URL ?? 'http://localhost:3000';
const testnet = config.fiberMode === 'testnet';
const check = (ok: boolean, what: string) => { if (!ok) throw new Error(`FAILED: ${what}`); console.log(`  ok: ${what}`); };

async function call<T>(path: string, link: string, body?: object): Promise<T> {
  const response = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${link.split('#')[1]}` }, body: body && JSON.stringify(body) });
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(`${path}: ${data.error}`);
  return data;
}

/** The restaurant's side of the channel, once nothing is in flight. */
async function restaurantBalance(): Promise<bigint> {
  const { pubkey } = await rpc<{ pubkey: string }>(config.customerRpc, 'node_info');
  for (let i = 0; i < 60; i++) {
    const { channels } = await rpc<{ channels: { state: { state_name: string }; local_balance: string; offered_tlc_balance: string; received_tlc_balance: string }[] }>(config.restaurantRpc, 'list_channels', [{ pubkey }]);
    const channel = channels.find((each) => each.state.state_name === 'ChannelReady');
    if (!channel) throw new Error('No open channel. Run "npm run fiber -- channel" first.');
    // Not pending_tlcs: the node lists finished payments there until the channel is next used.
    if (!BigInt(channel.offered_tlc_balance) && !BigInt(channel.received_tlc_balance)) return BigInt(channel.local_balance);
    await sleep(1000);
  }
  throw new Error('Cannot check balances: money is still held for another order. Finish any open orders, then run this again.');
}

async function order(name: string, promiseMinutes: number, arriveWhen: (view: OrderView) => boolean) {
  console.log(name);
  const before = testnet ? await restaurantBalance() : 0n;
  const { id, links } = await call<{ id: string; links: Record<'customer' | 'rider' | 'restaurant', string> }>('/api/orders', '#',
    { item: `Test: ${name}`, total: 10 * SHANNONS, guarantee: 2 * SHANNONS, promiseMinutes, fast: true });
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
  await call(`/api/orders/${id}/confirm`, links.rider, { code });
  const end = await until((view) => view.finished);
  check(end.simulated === !testnet, testnet ? 'used real testnet payments' : 'used simulated payments');
  check(end.returned + end.paid === end.total, `${formatCkb(end.returned)} returned + ${formatCkb(end.paid)} paid = ${formatCkb(end.total)}`);
  check(end.returned === Math.min(20, end.lateMinutes) * SHANNONS / 10, `${end.lateMinutes} late minutes returned the right amount`);
  if (testnet) check((await restaurantBalance()) - before === BigInt(end.paid), 'restaurant channel balance rose by exactly the amount paid');
  console.log(`  receipt: ${base}/receipt/${id}#${links.customer.split('#')[1]}`);
}

await order('On-time order', 10, () => true);
await order('Late order', 1, (view) => view.lateMinutes >= 5);
console.log('Both orders passed.');
