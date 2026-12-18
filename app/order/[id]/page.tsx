'use client';
import Link from 'next/link';
import { use } from 'react';
import { useOrder } from '@/components/client.ts';
import { Finished, LiveStatus, Problem, Qr, Shell, Stubs, Waiting, countdown, units } from '@/components/ui.tsx';
import { formatCkb } from '@/lib/money.ts';

export default function CustomerOrder({ params }: { params: Promise<{ id: string }> }) {
  const { order, now, linkError, offline, error, busy, act } = useOrder(use(params).id);
  if (!order || linkError) return <Waiting linkError={linkError} offline={offline} />;
  const { score, claimLocation } = order;
  return (
    <Shell order={order} offline={offline}>
      {order.state === 'Created' && <>
        <h1>Done in {units(order.promiseMinutes, order.unit)}, or money back every {order.unit}.</h1>
        <p>{order.item} from {order.seller}</p>
        <dl className="sums">
          <div><dt>Price</dt><dd>{formatCkb(order.total, order.asset)}</dd></div>
          <div><dt>Back for each late {order.unit}</dt><dd>{formatCkb(Math.floor(order.guarantee / order.pieces.length), order.asset)}</dd></div>
          <div><dt>Most you get back for lateness</dt><dd>{formatCkb(order.guarantee, order.asset)}</dd></div>
          <div><dt>Over 60 {order.unit}s late</dt><dd>{formatCkb(order.total, order.asset)} back</dd></div>
          {score.orders > 0 && <div><dt>This seller’s record</dt><dd><Link href={`/sellers/${encodeURIComponent(order.seller)}`}>{`${score.onTime} of ${score.orders} on time`}</Link></dd></div>}
        </dl>
        <button disabled={busy} onClick={() => act('pay')}>Hold payment</button>
        <Problem text={error} />
        <p className="caption">Your money is held, not sent. The seller gets it when the job is done. LateBack’s server controls the release. In this test, a demo wallet pays for you.</p>
      </>}
      {order.state === 'Holding' && <>
        <h1>Holding your payment</h1>
        <progress max={order.partCount} value={order.heldParts} aria-label="Parts held" />
        <p role="status">{order.heldParts} of {order.partCount} parts held. The clock starts when all are held.</p>
      </>}
      {['Active', 'Late', 'ArrivalClaimed'].includes(order.state) && <>
        <LiveStatus order={order} now={now} />
        {order.state === 'ArrivalClaimed' && (
          <section className="ask" role="alert">
            <h2>The seller says it’s done. Is that right?</h2>
            {claimLocation && <p><a target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${claimLocation.lat}&mlon=${claimLocation.lon}#map=17/${claimLocation.lat}/${claimLocation.lon}`}>See where they were when they said so</a></p>}
            <div className="pair"><button disabled={busy} onClick={() => act('respond', { here: true })}>Yes, it’s done</button>
              <button disabled={busy} className="quiet" onClick={() => act('respond', { here: false })}>Not yet</button></div>
            <p>No answer in {countdown(order.answerBy!, now, order)} counts as yes.</p>
          </section>
        )}
        <Stubs order={order} />
        <Problem text={error} />
        <section className="stack">
          <h2>Show this code when it’s done</h2>
          <p>It confirms you got what you paid for and stops the clock. Don’t share it before then.</p>
          <Qr text={order.code!} label="Your code" />
          <p className="code">{order.code!.slice(0, 5)} {order.code!.slice(5)}</p>
        </section>
      </>}
      {(order.state === 'Delivered' || order.state === 'Cancelled') && <Finished order={order} />}
    </Shell>
  );
}
