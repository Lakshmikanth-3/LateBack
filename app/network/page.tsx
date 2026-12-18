'use client';
import { ChannelProofPanel } from '@/components/proof.tsx';
import { OrderRow, usePoll } from '@/components/pages.tsx';
import { Shell } from '@/components/ui.tsx';
import { formatCkb } from '@/lib/money.ts';
import type { networkStats } from '@/lib/stats.ts';

type Stats = ReturnType<typeof networkStats>;

export default function Network() {
  const { data, error } = usePoll<Stats>('/api/stats', 3000);
  return (
    <Shell title="Live network">
      <h1>Live network</h1>
      <p>Everything here comes from the two Fiber nodes and LateBack’s records, and updates every few seconds.</p>
      <ChannelProofPanel />
      {error && <p className="notice" role="status">{error}</p>}
      {data && <>
        <dl className="stats">
          <div><dt>Orders running now</dt><dd>{data.openOrders}</dd></div>
          <div><dt>Payments held now</dt><dd>{data.heldParts}</dd></div>
          <div><dt>Orders finished</dt><dd>{data.finishedOrders}</dd></div>
          <div><dt>Payments settled or cancelled</dt><dd>{data.settledParts}</dd></div>
        </dl>
        <div>
          <p className="caption">Held payments in the channel: {data.heldParts} of the {data.inFlightLimit} Fiber allows at once</p>
          <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={data.inFlightLimit} aria-valuenow={data.heldParts} aria-label="Held payments">
            <span style={{ width: `${Math.min(100, (data.heldParts / data.inFlightLimit) * 100)}%` }} />
          </div>
        </div>
        {data.moved.filter((coin) => coin.paid + coin.returned > 0).map((coin) => (
          <p key={coin.asset}>In {coin.asset}: <strong>{formatCkb(coin.paid, coin.asset)}</strong> paid to sellers, <strong>{formatCkb(coin.returned, coin.asset)}</strong> returned to customers for lateness.</p>
        ))}
        <h2>Latest finished orders</h2>
        {data.recent.length ? <ul className="rows">{data.recent.map((order, i) => <OrderRow key={i} order={order} />)}</ul> : <p>No finished orders yet.</p>}
      </>}
    </Shell>
  );
}
