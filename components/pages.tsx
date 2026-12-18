'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { OrderSummary } from '@/lib/stats.ts';
import { formatCkb } from '@/lib/money.ts';

/** Links to the pages that are not about one order. */
export function SiteLinks() {
  return (
    <nav className="site-links" aria-label="More">
      <Link href="/business">For businesses</Link><Link href="/how">How it works on Fiber</Link><Link href="/network">Live network</Link><Link href="/orders">My orders</Link><Link href="/new">Create an order</Link>
    </nav>
  );
}

/** Loads a public JSON page every few seconds. */
export function usePoll<T>(path: string, everyMs = 5000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let stopped = false;
    const load = () => fetch(path).then(async (response) => {
      const body = await response.json();
      if (stopped) return;
      if (!response.ok) return setError(body.error ?? 'Could not load this.');
      setData(body as T);
      setError('');
    }).catch(() => !stopped && setError('Could not reach the server. Trying again.'));
    load();
    const timer = setInterval(load, everyMs);
    return () => { stopped = true; clearInterval(timer); };
  }, [path, everyMs]);
  return { data, error };
}

const ago = (at: number) => {
  const minutes = Math.round((Date.now() - at) / 60_000);
  return minutes < 1 ? 'just now' : minutes < 60 ? `${minutes} min ago` : minutes < 48 * 60 ? `${Math.round(minutes / 60)} h ago` : `${Math.round(minutes / 1440)} days ago`;
};

/** One finished order, with where its money went. */
export function OrderRow({ order, showSeller = true }: { order: OrderSummary; showSeller?: boolean }) {
  const outcome = !order.delivered ? 'Not done in time: all returned' : order.late ? `${order.late} ${order.unit}${order.late === 1 ? '' : 's'} late` : 'On time';
  return (
    <li>
      <p><strong>{order.item}</strong>{showSeller && <> from <Link href={`/sellers/${encodeURIComponent(order.seller)}`}>{order.seller}</Link></>}</p>
      <p className={order.delivered && !order.late ? 'ok' : 'late-text'}>{outcome}{order.fast ? ' (fast demo)' : ''}</p>
      <p className="caption">{formatCkb(order.returned, order.asset)} back to the customer · {formatCkb(order.paid, order.asset)} to the seller · {ago(order.endedAt)}</p>
    </li>
  );
}
