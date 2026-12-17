'use client';
import { useEffect, useState } from 'react';
import type { ChannelProof } from '@/lib/fiber/network.ts';
import { formatCkb } from '@/lib/money.ts';

/** Live proof that the payments are real: the Fiber channel and its funding transaction on CKB testnet. */
export function ChannelProofPanel() {
  const [proof, setProof] = useState<Partial<ChannelProof> | null>(null);
  useEffect(() => {
    const load = () => fetch('/api/network').then((r) => r.json()).then(setProof).catch(() => setProof({ ready: false }));
    load();
    const timer = setInterval(load, 15_000);
    return () => clearInterval(timer);
  }, []);
  if (!proof) return null;
  if (!proof.ready || !proof.fundingTx) return <p className="caption">The Fiber channel can’t be reached right now.</p>;
  return (
    <div className="channel" aria-label="Live Fiber channel">
      <p><strong>Live Fiber channel, open on CKB testnet</strong></p>
      <p>Customer side {formatCkb(proof.customer!)} · Seller side {formatCkb(proof.seller!)}</p>
      <p><a href={proof.explorer} target="_blank" rel="noreferrer">See the channel’s funding transaction on the CKB explorer ↗</a></p>
    </div>
  );
}
