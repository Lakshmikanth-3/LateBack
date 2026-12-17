import { config } from '../config.ts';
import type { Asset } from '../money.ts';
import { assetOf } from './assets.ts';
import { rpc } from './rpc.ts';

type Channel = { channel_outpoint: string; state: { state_name: string }; local_balance: string; remote_balance: string; funding_udt_type_script: { args: string } | null };
export type ChannelProof = { asset: Asset; ready: boolean; fundingTx: string; explorer: string; customer: number; seller: number };

const shannons = (hex: string) => Number(BigInt(hex));

/** The open channels between the two nodes, one per coin, as the customer's node reports them. Public facts only: channels are on-chain. */
export async function channelProofs(): Promise<ChannelProof[]> {
  const { channels } = await rpc<{ channels: Channel[] }>(config.customerRpc, 'list_channels', [{}]);
  return channels.flatMap((channel) => {
    const asset = assetOf(channel.funding_udt_type_script);
    if (!asset) return [];
    const fundingTx = channel.channel_outpoint.slice(0, 66); // the outpoint is the funding transaction hash plus an index
    return [{
      asset, ready: channel.state.state_name === 'ChannelReady', fundingTx,
      explorer: `https://testnet.explorer.nervos.org/transaction/${fundingTx}`,
      customer: shannons(channel.local_balance), seller: shannons(channel.remote_balance),
    }];
  });
}
