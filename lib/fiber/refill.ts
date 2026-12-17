import { SHANNONS, formatCkb } from '../money.ts';
import { assetOf, udtFields } from './assets.ts';
import { rpc } from './rpc.ts';

type Channel = { state: { state_name: string }; local_balance: string; remote_balance: string; funding_udt_type_script: { args: string } | null };
const LOW = 110 * SHANNONS;
const SELLER_KEEPS = 20 * SHANNONS;
const SMALLEST = 20 * SHANNONS;

/** Both demo nodes are ours, and orders only move money one way. When the customer node runs low in a coin, the seller node pays it back over Fiber. */
export async function refillCustomer(customer: string, seller: string): Promise<void> {
  const { pubkey } = await rpc<{ pubkey: string }>(seller, 'node_info');
  const { channels } = await rpc<{ channels: Channel[] }>(customer, 'list_channels', [{ pubkey }]);
  for (const channel of channels.filter((each) => each.state.state_name === 'ChannelReady')) {
    const asset = assetOf(channel.funding_udt_type_script);
    if (!asset) continue;
    const amount = Number(channel.remote_balance) - SELLER_KEEPS;
    if (Number(channel.local_balance) >= LOW || amount < SMALLEST) continue; // remote_balance leaves out money still held for orders
    const { invoice_address } = await rpc<{ invoice_address: string }>(customer, 'new_invoice',
      [{ amount: `0x${amount.toString(16)}`, currency: 'Fibt', description: 'LateBack demo refill', ...udtFields(asset) }]);
    await rpc(seller, 'send_payment', [{ invoice: invoice_address }]);
    console.log(`Refilled the demo customer with ${formatCkb(amount, asset)}`);
  }
}
