'use client';
import Link from 'next/link';
import { ChannelProofPanel } from '@/components/proof.tsx';
import { Shell } from '@/components/ui.tsx';

/** 1 main payment and 20 late pieces, and what happens to each in three endings. */
function Diagram() {
  const rows = [
    { label: 'Done on time', returned: 0, main: 'paid' },
    { label: 'Done 7 minutes late', returned: 7, main: 'paid' },
    { label: 'Not done 60 minutes after the promise', returned: 20, main: 'returned' },
  ];
  const size = 15, gap = 4, left = 84;
  return (
    <svg className="diagram" viewBox="0 0 560 250" role="img" aria-labelledby="diagram-title">
      <title id="diagram-title">Each order is 21 hold invoices. On time, all 21 are paid to the seller. 7 minutes late, 7 late pieces are cancelled and go back to the customer and 14 invoices are paid. Not done by the cutoff, all 21 are cancelled and everything goes back.</title>
      {rows.map((row, r) => {
        const y = 22 + r * 78;
        return (
          <g key={row.label}>
            <text x="0" y={y} fontSize="13" fontWeight="600" fill="#15171a">{row.label}</text>
            <rect x="0" y={y + 12} width={left - 10} height={size + 12} rx="8" fill={row.main === 'paid' ? '#1d6b38' : '#d93407'} />
            <text x={(left - 10) / 2} y={y + 30} fontSize="11" textAnchor="middle" fill="#fff">Main {row.main === 'paid' ? '✓' : '↩'}</text>
            {Array.from({ length: 20 }, (_, i) => {
              const back = i < row.returned;
              return (
                <g key={i}>
                  <rect x={left + i * (size + gap) + 4} y={y + 18} width={size} height={size} rx="4" fill={back ? '#d93407' : '#1d6b38'} />
                  <text x={left + i * (size + gap) + 4 + size / 2} y={y + 29} fontSize="9" textAnchor="middle" fill="#fff">{back ? '↩' : '✓'}</text>
                </g>
              );
            })}
            <text x="0" y={y + 54} fontSize="11.5" fill="#555a60">{row.returned === 0 ? 'All 21 invoices settled: the seller gets everything.' : row.returned === 20 ? 'All 21 invoices cancelled: the customer gets everything back.' : '7 late pieces cancelled (back to the customer), 14 invoices settled.'}</text>
          </g>
        );
      })}
    </svg>
  );
}

export default function How() {
  return (
    <Shell title="How it works on Fiber">
      <div className="prose">
        <h1>How LateBack uses Fiber</h1>
        <div className="channel">
          <p><strong>In plain words</strong></p>
          <p>1. You pay, but the money waits in a safe middle place instead of going straight to the business.</p>
          <p>2. Every minute (or hour) the business is late, a small part of it comes back to you, automatically.</p>
          <p>3. When the job is done, the business gets what is left, instantly. Nobody has to ask for a refund.</p>
          <p className="caption">The rest of this page explains how that works on Fiber, for the technically curious.</p>
        </div>
        <p>Fiber is the payment channel network on CKB. LateBack uses one Fiber feature, the <strong>hold invoice</strong>: the customer’s money is locked in the channel, but it only reaches the seller when LateBack reveals a secret. If LateBack cancels the invoice instead, the money never leaves the customer.</p>

        <h2>One order is 21 hold invoices</h2>
        <p>The price is split into 1 main payment and 20 equal late pieces. The 20 pieces add up to the late guarantee the seller chose. All 21 are held when the customer pays, and the clock starts.</p>
        <Diagram />
        <p className="caption">Green ✓ = settled, paid to the seller. Orange ↩ = cancelled, the money stays with the customer.</p>

        <h2>What happens, step by step</h2>
        <ol className="flow">
          <li><span><strong>Hold.</strong> The seller’s node creates 21 hold invoices. The customer’s node pays all 21, and Fiber locks them in the channel.</span></li>
          <li><span><strong>Late.</strong> For each full minute (or hour) past the promise, the worker cancels one late piece. It goes back to the customer at once, with no refund request.</span></li>
          <li><span><strong>Done.</strong> Staff scan the customer’s code. The worker settles the main payment and every piece still held, so the seller is paid instantly.</span></li>
          <li><span><strong>Not done in time.</strong> 60 units after the promise, everything is cancelled and the customer has it all back.</span></li>
        </ol>

        <h2>Why it needs Fiber</h2>
        <p>An order can need 21 separate payment decisions in a few minutes. On the CKB chain each would be a transaction with a fee and a wait. On Fiber they cost almost nothing and finish in under a second. And because a late piece is cancelled rather than refunded, the seller never has to agree to give money back.</p>

        <h2>The channel, and its numbers</h2>
        <p>The two demo nodes share one real channel on CKB testnet. Its on-chain cell holds 600 CKB: 500 from the customer’s node and 100 the seller’s node adds when it accepts. Each side keeps a 99 CKB reserve plus 1 CKB for closing fees, so about 400 CKB can move. Fiber allows 125 payments in flight per channel, so LateBack keeps at most 5 orders open at once (5 × 21 = 105).</p>
        <ChannelProofPanel />

        <h2>What you have to trust</h2>
        <p>LateBack’s server keeps the secrets that release each piece, so you trust it to be honest and online. If it stayed offline past a hold’s expiry, the money would go back to the customer, and the seller would carry the loss. The customer’s wallet in this demo is a node the team runs.</p>
        <p><Link href="/network">See the live network</Link> · <Link href="/new">Create an order</Link></p>
      </div>
    </Shell>
  );
}
