'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { forgetOrders, readOrder, savedOrders } from '@/components/client.ts';
import type { SavedOrder } from '@/components/client.ts';
import { Shell } from '@/components/ui.tsx';
import { formatCkb } from '@/lib/money.ts';
import type { OrderView } from '@/lib/orders.ts';

type Loaded = SavedOrder & { view: OrderView | null };
const roles = [['seller', 'As a seller'], ['customer', 'As a customer'], ['staff', 'As staff']] as const;
const stateText: Record<string, string> = {
  Created: 'Waiting for payment', Holding: 'Holding payment', Active: 'Running, on time', Late: 'Running late',
  ArrivalClaimed: 'Waiting for the customer to answer', Delivered: 'Done', Cancelled: 'Cancelled',
};

export default function MyOrders() {
  const [orders, setOrders] = useState<Loaded[] | null>(null);
  useEffect(() => {
    let stopped = false;
    const load = async () => {
      const saved = savedOrders();
      const loaded = await Promise.all(saved.map(async (order) => ({ ...order, view: await readOrder(order.id, order.link).catch(() => null) })));
      if (!stopped) setOrders(loaded);
    };
    void load();
    const timer = setInterval(load, 5000);
    return () => { stopped = true; clearInterval(timer); };
  }, []);

  const selling = (orders ?? []).filter((order) => order.role === 'seller' && order.view);
  const done = selling.filter((order) => order.view!.state === 'Delivered');
  const sum = (pick: (view: OrderView) => number, asset: string) => selling.filter((o) => o.view!.asset === asset).reduce((total, o) => total + pick(o.view!), 0);
  const coins = [...new Set(selling.map((order) => order.view!.asset))];

  return (
    <Shell title="My orders">
      <h1>My orders</h1>
      <p>Orders you opened in this browser. They are kept on this device only.</p>
      {orders === null ? <p role="status">Loading…</p> : !orders.length ? (
        <><p>No orders here yet. Create one, or open a link someone sent you.</p><Link className="button" href="/new">Create an order</Link></>
      ) : <>
        {selling.length > 0 && <>
          <h2>Your business</h2>
          <dl className="stats">
            <div><dt>Orders</dt><dd>{selling.length}</dd></div>
            <div><dt>Done on time</dt><dd>{done.filter((o) => !o.view!.lateMinutes).length} of {done.length}</dd></div>
            {coins.map((coin) => <div key={coin}><dt>Paid to you</dt><dd>{formatCkb(sum((v) => v.paid, coin), coin)}</dd></div>)}
            {coins.map((coin) => <div key={`r${coin}`}><dt>Returned for lateness</dt><dd>{formatCkb(sum((v) => v.returned, coin), coin)}</dd></div>)}
          </dl>
          <p><Link href={`/sellers/${encodeURIComponent(selling[0].seller)}`}>See {selling[0].seller}’s public record</Link></p>
        </>}
        {roles.map(([role, title]) => {
          const mine = orders.filter((order) => order.role === role);
          if (!mine.length) return null;
          return (
            <section key={role}>
              <h2>{title}</h2>
              <ul className="rows">
                {mine.map((order) => (
                  <li key={order.id + order.role}>
                    <p><Link href={order.link}><strong>{order.item}</strong></Link> from {order.seller}</p>
                    {order.view
                      ? <p className="caption">{stateText[order.view.state] ?? order.view.state}{order.view.lateMinutes ? `, ${order.view.lateMinutes} ${order.view.unit}s late` : ''} · {formatCkb(order.view.total, order.view.asset)} · {formatCkb(order.view.returned, order.view.asset)} returned</p>
                      : <p className="caption">Could not load this order.</p>}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        <button type="button" className="quiet" onClick={() => { forgetOrders(); setOrders([]); }}>Forget these orders on this device</button>
      </>}
    </Shell>
  );
}
