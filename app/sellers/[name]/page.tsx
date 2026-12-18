'use client';
import Link from 'next/link';
import { use } from 'react';
import { OrderRow, usePoll } from '@/components/pages.tsx';
import { Shell } from '@/components/ui.tsx';
import type { sellerProfile } from '@/lib/stats.ts';

type Profile = ReturnType<typeof sellerProfile>;

export default function Seller({ params }: { params: Promise<{ name: string }> }) {
  const { name } = use(params);
  const { data, error } = usePoll<Profile>(`/api/sellers/${name}`, 10_000);
  const seller = decodeURIComponent(name);
  const rate = data && data.finished ? Math.round((data.onTime / data.finished) * 100) : null;
  return (
    <Shell title={`${seller}’s record`}>
      <h1>{seller}</h1>
      <p>Every finished LateBack order under this business name. Nobody can edit it: each result comes from how the payment was settled on Fiber.</p>
      {error && <p className="notice" role="status">{error}</p>}
      {data && (data.finished ? <>
        <dl className="stats">
          <div><dt>On time</dt><dd>{rate}%</dd></div>
          <div><dt>Done on time</dt><dd>{data.onTime}</dd></div>
          <div><dt>Done late</dt><dd>{data.late}</dd></div>
          <div><dt>Not done in time</dt><dd>{data.missed}</dd></div>
        </dl>
        {data.demo > 0 && <p className="caption">{data.demo} of these {data.finished} orders were sped-up demos, where a minute passes in seconds. They settled for real on Fiber testnet.</p>}
        <h2>Latest orders</h2>
        <ul className="rows">{data.recent.map((order, i) => <OrderRow key={i} order={order} showSeller={false} />)}</ul>
      </> : <p>No finished orders yet under this name.</p>)}
      <p><Link href={`/sellers/${name}/badge`}>Get a printable trust badge for {seller}</Link> · <Link href="/network">See all recent orders</Link></p>
    </Shell>
  );
}
