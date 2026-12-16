'use client';
import Link from 'next/link';
import { use, useState } from 'react';
import { useOrder } from '@/components/client.ts';
import { useDemo } from '@/components/demo.tsx';
import { Finished, LiveStatus, Problem, Qr, SendLink, Shell, Stubs, Waiting } from '@/components/ui.tsx';
import { formatCkb } from '@/lib/money.ts';

export default function Shop({ params }: { params: Promise<{ id: string }> }) {
  const { order, now, linkError, offline, error, busy, act } = useOrder(use(params).id);
  const demo = useDemo(order?.id ?? '-');
  const [sure, setSure] = useState(false);
  if (!order || linkError) return <Waiting linkError={linkError} offline={offline} />;
  const customer = order.links!.customer;
  const running = ['Active', 'Late', 'ArrivalClaimed'].includes(order.state);
  return (
    <Shell order={order} offline={offline}>
      {order.state === 'Created' && <>
        <h1>Send this to your customer</h1>
        <p>{order.item}, {formatCkb(order.total)}. The clock starts when their payment is held.</p>
        <Qr text={`${window.location.origin}${customer}`} label="Customer order link" />
        {demo && <Link className="button" href={customer}>Continue as the customer</Link>}
        <SendLink path={customer} label="Send link" quiet={!!demo} />
        {!demo && <a className="button quiet" href={customer} target="_blank" rel="noreferrer">Preview customer page</a>}
      </>}
      {order.state === 'Holding' && <><h1>Your customer is paying</h1><p role="status">{order.heldParts} of {order.partCount} parts held.</p></>}
      {running && <>
        <LiveStatus order={order} now={now} />
        <Stubs order={order} />
        {demo && <Link className="button" href={order.links!.rider}>Continue as the rider</Link>}
        <SendLink path={order.links!.rider} label="Send link to your rider" quiet={!!demo} />
        {!demo && <a className="button quiet" href={order.links!.rider} target="_blank" rel="noreferrer">Open rider page</a>}
        <p className="caption">Only your rider should have this link.</p>
        {order.state !== 'ArrivalClaimed' && (sure
          ? <div className="ask"><p>Cancel and return everything still held to the customer? This can’t be undone.</p>
              <div className="pair"><button className="quiet" onClick={() => setSure(false)}>Keep order</button>
                <button disabled={busy} onClick={() => act('cancel')}>Cancel order</button></div></div>
          : <button className="quiet" onClick={() => setSure(true)}>Cancel order</button>)}
        <Problem text={error} />
      </>}
      {(order.state === 'Delivered' || order.state === 'Cancelled') && <Finished order={order} />}
    </Shell>
  );
}
