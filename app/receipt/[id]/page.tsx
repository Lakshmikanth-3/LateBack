'use client';
import Link from 'next/link';
import { use } from 'react';
import { useOrder } from '@/components/client.ts';
import { useDemo } from '@/components/demo.tsx';
import { Shell, Stubs, Waiting, clockTime, units } from '@/components/ui.tsx';
import { formatCkb } from '@/lib/money.ts';
import { ChannelProofPanel } from '@/components/proof.tsx';
import type { Receipt } from '@/lib/orders.ts';

const orderPage = { seller: 'seller', customer: 'order', staff: 'staff' };
const states = { open: 'Not held', held: 'Held', returned: 'Returned to customer', paid: 'Paid to seller', failed: 'Never taken' };
const confirmedBy = { code: 'Confirmed by code', customer: 'Confirmed by customer', staff: 'Customer didn’t answer, so yes' };
const cancelled = { cutoff: 'Not done in time', seller: 'Cancelled by seller', payment_failed: 'Payment could not be held' };

export default function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { order, linkError, offline } = useOrder<Receipt>(use(params).id, '/receipt');
  const demo = useDemo(order?.id ?? '-');
  if (!order || linkError) return <Waiting linkError={linkError} offline={offline} />;
  const token = window.location.hash; // the order has loaded, so this is the browser
  return (
    <Shell order={order} offline={offline} title={`Receipt: ${order.item}`}>
      <h1>Receipt</h1>
      <p>{order.item} from {order.seller}</p>
      <dl className="sums">
        {order.promisedAt && <div><dt>Promised by</dt><dd>{clockTime(order.promisedAt, order)}</dd></div>}
        {order.arrivalAt && <div><dt>Done at</dt><dd>{clockTime(order.arrivalAt, order)}</dd></div>}
        {order.arrivalAt && <div><dt>Late by</dt><dd>{order.lateMinutes ? units(order.lateMinutes, order.unit) : 'On time'}</dd></div>}
        {order.arrivalMethod && <div><dt>Confirmation</dt><dd>{confirmedBy[order.arrivalMethod as keyof typeof confirmedBy]}</dd></div>}
        {order.endReason && <div><dt>Result</dt><dd>{cancelled[order.endReason as keyof typeof cancelled]}</dd></div>}
        <div><dt>Returned to customer</dt><dd>{formatCkb(order.returned, order.asset)}</dd></div>
        <div><dt>Paid to seller</dt><dd>{formatCkb(order.paid, order.asset)}</dd></div>
        <div><dt>Order total</dt><dd>{formatCkb(order.total, order.asset)}</dd></div>
      </dl>
      {!order.finished && <p role="status">Moving the last pieces…</p>}
      {order.endReason !== 'payment_failed' && <Stubs order={order} />}
      <details>
        <summary>Payment proof</summary>
        <p>Each part was its own hold invoice on Fiber testnet. Status is what the two nodes reported. For a returned part, “Cancelled” and “failed” are correct: the payment was called off, so the money stayed with the customer.</p>
        <ul className="proof">
          {order.parts.map((part) => (
            <li key={part.hash}>
              <strong>{part.type === 'main' ? 'Main payment' : `Late piece ${part.position}`}</strong>, {formatCkb(part.amount, order.asset)}: {states[part.state]}<br />
              Invoice {part.invoiceStatus ?? 'not created'}, payment {part.paymentStatus ?? 'not sent'}<br />
              <code>{part.hash}</code>
            </li>
          ))}
        </ul>
        <ChannelProofPanel />
      </details>
      <Link className="button quiet" href={`/${orderPage[order.role]}/${order.id}${token}`}>Back to the order</Link>
      {demo
        ? <Link className="button" href="/">Try another order</Link>
        : order.role === 'seller' && <Link className="button quiet" href="/new">Create another order</Link>}
    </Shell>
  );
}
