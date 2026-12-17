'use client';
import { useEffect, useState } from 'react';
import type { ChannelProof } from '@/lib/fiber/network.ts';
import { formatCkb } from '@/lib/money.ts';

/** Live proof that the payments are real: each Fiber channel and its funding transaction on CKB testnet. */
export function ChannelProofPanel() {
  const [channels, setChannels] = useState<ChannelProof[] | null>(null);
  useEffect(() => {
    const load = () => fetch('/api/network').then((r) => r.json()).then((body) => setChannels(body.channels ?? [])).catch(() => setChannels([]));
    load();
    const timer = setInterval(load, 15_000);
    return () => clearInterval(timer);
  }, []);
  if (!channels) return null;
  const ready = channels.filter((channel) => channel.ready);
  if (!ready.length) return <p className="caption">The Fiber channel can’t be reached right now.</p>;
  return (
    <div className="channel" aria-label="Live Fiber channels">
      <p><strong>Live Fiber {ready.length > 1 ? 'channels' : 'channel'}, open on CKB testnet</strong></p>
      {ready.map((channel) => (
        <p key={channel.fundingTx}>{channel.asset}: customer side {formatCkb(channel.customer, channel.asset)} · seller side {formatCkb(channel.seller, channel.asset)} · <a href={channel.explorer} target="_blank" rel="noreferrer">funding transaction ↗</a></p>
      ))}
    </div>
  );
}
