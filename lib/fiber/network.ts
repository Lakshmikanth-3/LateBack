import { config } from '../config.ts';
import { rpc } from './rpc.ts';

type Channel = { channel_outpoint: string; state: { state_name: string }; local_balance: string; remote_balance: string };
export type ChannelProof = { ready: boolean; fundingTx: string; explorer: string; customer: number; seller: number };

const shannons = (hex: string) => Number(BigInt(hex));

/** The open channel between the two nodes, as the customer's node reports it. Public facts only: the channel is on-chain. */
export async function channelProof(): Promise<ChannelProof | null> {
  const { channels } = await rpc<{ channels: Channel[] }>(config.customerRpc, 'list_channels', [{}]);
  const channel = channels.find((each) => each.state.state_name === 'ChannelReady') ?? channels[0];
  if (!channel) return null;
  const fundingTx = channel.channel_outpoint.slice(0, 66); // the outpoint is the funding transaction hash plus an index
  return {
    ready: channel.state.state_name === 'ChannelReady', fundingTx,
    explorer: `https://testnet.explorer.nervos.org/transaction/${fundingTx}`,
    customer: shannons(channel.local_balance), seller: shannons(channel.remote_balance),
  };
}
