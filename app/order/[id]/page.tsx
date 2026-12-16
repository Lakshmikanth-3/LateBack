'use client';
import { use } from 'react';
import { useOrder } from '@/components/client.ts';
import { Finished, LiveStatus, Problem, Qr, Shell, Stubs, Waiting, countdown, minutes } from '@/components/ui.tsx';
import { formatCkb } from '@/lib/money.ts';

export default function CustomerOrder({ params }: { params: Promise<{ id: string }> }) {
  const { order, now, linkError, offline, error, busy, act } = useOrder(use(params).id);
  if (!order || linkError) return <Waiting linkError={linkError} offline={offline} />;
  const { score, claimLocation } = order;
  return (
    <Shell order={order} offline={offline}>
      {order.state === 'Created' && <>
        <h1>Here in {minutes(order.promiseMinutes)}, or money back every minute.</h1>
        <p>{order.item} from {order.restaurant}</p>
        <dl className="sums">
          <div><dt>Price</dt><dd>{formatCkb(order.total)}</dd></div>
          <div><dt>Back for each late minute</dt><dd>{formatCkb(Math.floor(order.guarantee / order.pieces.length))}</dd></div>
          <div><dt>Most you get back for lateness</dt><dd>{formatCkb(order.guarantee)}</dd></div>
          <div><dt>Over 60 minutes late</dt><dd>{formatCkb(order.total)} back</dd></div>
          <div><dt>Restaurant’s record</dt><dd>{score.orders ? `${score.onTime} of ${score.orders} on time` : 'No orders yet'}</dd></div>
        </dl>
        <button disabled={busy} onClick={() => act('pay')}>Hold payment</button>
        <Problem text={error} />
        <p className="caption">Your money is held, not sent. The restaurant gets it when your food arrives. LateBack’s server controls the release. In this test, a demo wallet pays for you.</p>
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
            <h2>The rider says they have arrived. Is your food here?</h2>
            {claimLocation && <p><a target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${claimLocation.lat}&mlon=${claimLocation.lon}#map=17/${claimLocation.lat}/${claimLocation.lon}`}>See the rider’s phone location</a></p>}
            <div className="pair"><button disabled={busy} onClick={() => act('respond', { here: true })}>Yes, it’s here</button>
              <button disabled={busy} className="quiet" onClick={() => act('respond', { here: false })}>Not here</button></div>
            <p>No answer in {countdown(order.answerBy!, now, order.minuteMs)} counts as yes.</p>
          </section>
        )}
        <Stubs order={order} />
        <Problem text={error} />
        <section className="stack">
          <h2>Show this code when your food arrives</h2>
          <p>It tells us you have your food and stops the clock. Don’t share it before then.</p>
          <Qr text={order.code!} label="Arrival code" />
          <p className="code">{order.code!.slice(0, 5)} {order.code!.slice(5)}</p>
        </section>
      </>}
      {(order.state === 'Delivered' || order.state === 'Cancelled') && <Finished order={order} />}
    </Shell>
  );
}
