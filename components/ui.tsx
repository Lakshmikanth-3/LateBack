'use client';
import Link from 'next/link';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { formatCkb } from '@/lib/money.ts';
import type { OrderView } from '@/lib/orders.ts';

export function Shell({ order, offline, children }: { order?: OrderView | null; offline?: boolean; children: ReactNode }) {
  return (
    <div className="shell">
      <header>
        <Link href="/" className="brand">LateBack</Link>
        {order?.fast && <span className="tag">Fast demo: 1 minute = {order.minuteMs / 1000} seconds</span>}
      </header>
      {offline && <p className="notice" role="status">Connection lost. Trying again. Your order is still running.</p>}
      <main>{children}</main>
      {order && (
        <footer>{order.simulated
          ? 'Simulated payments. No money is moving.'
          : 'Test money on a test network. It has no real value.'}</footer>
      )}
    </div>
  );
}

export function Waiting({ linkError, offline }: { linkError: string; offline: boolean }) {
  return (
    <Shell offline={offline}>
      {linkError ? <><h1>This page can’t open</h1><p>{linkError} Ask the restaurant to send it again.</p></> : <p role="status">Loading the order…</p>}
    </Shell>
  );
}

export const Problem = ({ text }: { text: string }) => (text ? <p className="problem" role="alert">{text}</p> : null);

export function Qr({ text, label }: { text: string; label: string }) {
  const [image, setImage] = useState('');
  useEffect(() => { void QRCode.toDataURL(text, { margin: 2, width: 480, errorCorrectionLevel: 'M' }).then(setImage); }, [text]);
  // eslint-disable-next-line @next/next/no-img-element
  return image ? <img className="qr" src={image} alt={label} width={240} height={240} /> : <div className="qr" />;
}

/** The late guarantee as 20 tear-off stubs. A returned stub drops and shows an arrow, so color is never the only sign. */
export function Stubs({ order }: { order: OrderView }) {
  const returned = order.pieces.filter((piece) => piece.state === 'returned').length;
  const paid = order.pieces.filter((piece) => piece.state === 'paid').length;
  return (
    <section aria-label="Late guarantee">
      <div className="stubs" aria-hidden>
        {order.pieces.map((piece, i) => (
          <span key={i} data-state={piece.state === 'held' && piece.leaving ? 'leaving' : piece.state}>
            {piece.state === 'returned' ? '↩' : piece.state === 'paid' ? '✓' : i + 1}
          </span>
        ))}
      </div>
      <p className="caption">
        {returned} of {order.pieces.length} pieces returned{paid > 0 && `, ${paid} paid to the restaurant`}. Each piece is about {formatCkb(Math.floor(order.guarantee / order.pieces.length))}.
      </p>
    </section>
  );
}

export const minutes = (count: number) => `${count} ${count === 1 ? 'minute' : 'minutes'}`;
export const clockTime = (at: number) =>
  new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' });

/** Time left in order minutes, so fast demo mode counts down the same way. */
export function countdown(until: number, now: number, minuteMs: number): string {
  const seconds = Math.max(0, Math.ceil(((until - now) / minuteMs) * 60));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** The same clock and the same amounts for the customer, restaurant and rider. */
export function LiveStatus({ order, now }: { order: OrderView; now: number }) {
  if (order.state === 'ArrivalClaimed') {
    return <div className="status"><p>The clock is paused at</p><h1 className="big">{order.lateMinutes ? `${order.lateMinutes} min late` : 'On time'}</h1>
      <p>{formatCkb(order.returned)} returned</p></div>;
  }
  if (now > order.promisedAt!) {
    return <div className="status late"><p>Past the promised time</p><h1 className="big">{order.lateMinutes || "Under 1"} min late</h1>
      <p><strong>{formatCkb(order.returned)} returned</strong> to the customer</p></div>;
  }
  return <div className="status"><p>Arriving within</p><h1 className="big" role="timer">{countdown(order.promisedAt!, now, order.minuteMs)}</h1>
    <p>Promised by {clockTime(order.promisedAt!)}</p></div>;
}

export function Finished({ order }: { order: OrderView }) {
  const [token, setToken] = useState('');
  useEffect(() => setToken(window.location.hash), []);
  const delivered = order.state === 'Delivered';
  const why = order.endReason === 'payment_failed' ? 'The payment could not be held, so the order did not start.'
    : order.endReason === 'restaurant' ? 'The restaurant cancelled the order.' : 'The order did not arrive in time.';
  return (
    <>
      <h1>{delivered ? (order.lateMinutes ? `Arrived ${minutes(order.lateMinutes)} late` : 'Arrived on time') : 'Order cancelled'}</h1>
      {!delivered && <p>{why}</p>}
      {order.endReason !== 'payment_failed' && (
        <dl className="sums">
          <div><dt>Returned to customer</dt><dd>{formatCkb(order.returned)}</dd></div>
          <div><dt>Paid to restaurant</dt><dd>{formatCkb(order.paid)}</dd></div>
        </dl>
      )}
      {!order.finished && <p role="status">Moving the last pieces…</p>}
      <Link className="button" href={`/receipt/${order.id}${token}`}>See receipt</Link>
    </>
  );
}
