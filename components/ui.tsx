'use client';
import Link from 'next/link';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { formatCkb } from '@/lib/money.ts';
import { SiteLinks } from './pages.tsx';
import type { OrderView } from '@/lib/orders.ts';
import type { Unit } from '@/lib/rules.ts';
import { DemoBar } from './demo.tsx';
import { SandTimer } from './sand-timer.tsx';

/** The small sand timer from the app icon. */
export const Logo = () => (
  <svg className="logo" viewBox="0 0 24 24" aria-hidden><path d="M4 2h16M4 22h16M6 2c0 5 4.5 7 4.5 10S6 17 6 22M18 2c0 5-4.500 7-4.500 10s4.500 5 4.500 10" /><path className="sand" d="M8 21c.5-3 2.500-4 4-5 1.500 1 3.500 2 4 5z" /></svg>
);

const viewNames = { seller: 'Seller', customer: 'Customer', staff: 'Staff' };

export function Shell({ order, offline, title, children }: { order?: OrderView | null; offline?: boolean; title?: string; children: ReactNode }) {
  const view = order ? viewNames[order.role] : '';
  const name = title ?? (view ? `${view}: ${order!.item}` : 'Order');
  useEffect(() => { document.title = `${name} | LateBack`; }, [name]);
  return (
    <div className="shell">
      <header>
        <Link href="/" className="brand"><Logo />LateBack</Link>
        {view && <span className="tag quiet-tag">{view} view</span>}
      </header>
      {order?.fast && <p className="tag">Fast demo: 1 {order.unit} = {order.minuteMs / 1000} seconds</p>}
      {order && <DemoBar order={order} />}
      {offline && <p className="notice" role="status">Connection lost. Trying again. Your order is still running.</p>}
      <main>{children}</main>
      <footer>{order && <p>Real payments on Fiber testnet, with test money that has no real value.</p>}<SiteLinks /></footer>
    </div>
  );
}

export function Waiting({ linkError, offline }: { linkError: string; offline: boolean }) {
  return (
    <Shell offline={offline}>
      {linkError ? <><h1>This page can’t open</h1><p>{linkError} Check that you copied all of it, or ask the seller to send it again.</p><Link className="button" href="/">Go to the home page</Link></> : <p role="status">Loading the order…</p>}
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

/** Opens the phone's share sheet, or copies the link where there is none. */
export function SendLink({ path, label, quiet }: { path: string; label: string; quiet?: boolean }) {
  const [result, setResult] = useState('');
  const send = async () => {
    const url = `${window.location.origin}${path}`;
    try {
      if (navigator.share) await navigator.share({ url });
      else {
        await navigator.clipboard.writeText(url);
        setResult('Link copied.');
      }
    } catch (problem) {
      if ((problem as Error).name !== 'AbortError') setResult('Could not share from this browser. Open the page and copy its address.');
    }
  };
  return <><button type="button" className={quiet ? 'quiet' : undefined} onClick={send}>{label}</button>{result && <p className="caption" role="status">{result}</p>}</>;
}

/** The late guarantee as 20 coins. A returned coin shows an arrow, so color is never the only sign. */
export function Stubs({ order }: { order: OrderView }) {
  const returned = order.pieces.filter((piece) => piece.state === 'returned').length;
  const paid = order.pieces.filter((piece) => piece.state === 'paid').length;
  const onTheWay = order.pieces.filter((piece) => piece.state === 'held' && piece.leaving).length;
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
        {returned} of {order.pieces.length} pieces returned{onTheWay > 0 && `, ${onTheWay} on the way back`}{paid > 0 && `, ${paid} paid to the seller`}. Each piece is about {formatCkb(Math.floor(order.guarantee / order.pieces.length), order.asset)}.
      </p>
    </section>
  );
}

export const units = (count: number, unit: Unit) => `${count} ${unit}${count === 1 ? '' : 's'}`;
/** A promise made in hours can fall on another day, so it also shows the day. */
/** In the fast demo a whole hour passes in seconds, so the real clock time is marked as such. */
export const clockTime = (at: number, { unit, fast }: OrderView) =>
  new Date(at).toLocaleString([], unit === 'hour' && !fast
    ? { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }
    : { hour: 'numeric', minute: '2-digit', second: '2-digit' }) + (fast ? ' (sped-up demo)' : '');

/** Time left in the order's own minutes or hours, so fast demo mode counts down the same way. */
export function countdown(until: number, now: number, { minuteMs, unit }: OrderView): string {
  const seconds = Math.max(0, Math.ceil(((until - now) / minuteMs) * 60)); // sixtieths of the unit
  if (unit === 'hour') return `${Math.floor(seconds / 60)}h ${seconds % 60}m`;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** One piece is one twentieth of the sand, so the timer always matches the money. */
function OrderTimer({ order, flowing = false }: { order: OrderView; flowing?: boolean }) {
  const left = order.pieces.filter((piece) => !piece.leaving).length;
  return <SandTimer level={left / order.pieces.length} flowing={flowing && left > 0} accent="#ff5a2b" grid={5} label={`${left} of ${order.pieces.length} pieces still held`} />;
}

const short = { minute: 'min', hour: 'hr' };

/** The same clock and the same amounts for the customer, seller and staff. */
export function LiveStatus({ order, now }: { order: OrderView; now: number }) {
  if (order.state === 'ArrivalClaimed') {
    return <div className="status"><OrderTimer order={order} /><p>The clock is paused at</p><h1 className="big">{order.lateMinutes ? `${order.lateMinutes} ${short[order.unit]} late` : 'On time'}</h1>
      <p>{formatCkb(order.returned, order.asset)} returned</p></div>;
  }
  if (now > order.promisedAt!) {
    return <div className="status late"><OrderTimer order={order} flowing /><p>Past the promised time</p><h1 className="big">{order.lateMinutes || 'Under 1'} {short[order.unit]} late</h1>
      <p><strong>{formatCkb(order.returned, order.asset)} returned</strong> to the customer</p>
      {order.cutoffAt && <p>{order.lateMinutes >= order.pieces.length
        ? <>All late pieces are back. <strong>The whole {formatCkb(order.total, order.asset)} comes back in {countdown(order.cutoffAt, now, order)}</strong> unless it’s done first.</>
        : <>Done after {countdown(order.cutoffAt, now, order)} more? Then the whole {formatCkb(order.total, order.asset)} comes back.</>}</p>}</div>;
  }
  return <div className="status"><OrderTimer order={order} /><p>Due in</p><h1 className="big" role="timer">{countdown(order.promisedAt!, now, order)}</h1>
    <p>Promised by {clockTime(order.promisedAt!, order)}</p></div>;
}

export function Finished({ order }: { order: OrderView }) {
  const token = window.location.hash; // only ever shown after the order loads, so always in the browser
  const delivered = order.state === 'Delivered';
  const why = order.endReason === 'payment_failed' ? 'The payment could not be held, so the order did not start.'
    : order.endReason === 'seller' ? 'The seller cancelled the order.' : 'It wasn’t done in time, so all the money went back.';
  return (
    <>
      <h1>{delivered ? (order.lateMinutes ? `Done ${units(order.lateMinutes, order.unit)} late` : 'Done on time') : 'Order cancelled'}</h1>
      {!delivered && <p>{why}</p>}
      {order.endReason !== 'payment_failed' && (
        <dl className="sums">
          <div><dt>Returned to customer</dt><dd>{formatCkb(order.returned, order.asset)}</dd></div>
          <div><dt>Paid to seller</dt><dd>{formatCkb(order.paid, order.asset)}</dd></div>
        </dl>
      )}
      {!order.finished && <p role="status">Moving the last pieces…</p>}
      <Link className="button" href={`/receipt/${order.id}${token}`}>See receipt</Link>
    </>
  );
}
