import { SHANNONS, formatCkb } from '../money.ts';
import { rpc } from './rpc.ts';

type Channel = { state: { state_name: string }; local_balance: string; remote_balance: string; offered_tlc_balance: string; received_tlc_balance: string };
const LOW = 110 * SHANNONS;
const SELLER_KEEPS = 20 * SHANNONS;

/** Both demo nodes are ours, and orders only move money one way. When the customer node runs low, the seller node pays it back over Fiber. */
export async function refillCustomer(customer: string, seller: string): Promise<void> {
  const { pubkey } = await rpc<{ pubkey: string }>(seller, 'node_info');
  const { channels } = await rpc<{ channels: Channel[] }>(customer, 'list_channels', [{ pubkey }]);
  const channel = channels.find((each) => each.state.state_name === 'ChannelReady');
  if (!channel || Number(channel.offered_tlc_balance) || Number(channel.received_tlc_balance)) return; // not while money is in flight
  const amount = Number(channel.remote_balance) - SELLER_KEEPS;
  if (Number(channel.local_balance) >= LOW || amount <= 0) return;
  const { invoice_address } = await rpc<{ invoice_address: string }>(customer, 'new_invoice',
    [{ amount: `0x${amount.toString(16)}`, currency: 'Fibt', description: 'LateBack demo refill' }]);
  await rpc(seller, 'send_payment', [{ invoice: invoice_address }]);
  console.log(`Refilled the demo customer with ${formatCkb(amount)}`);
}
