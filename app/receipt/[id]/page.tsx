'use client';
import { use } from 'react';
import { useOrder } from '@/components/client.ts';
import { Shell, Stubs, Waiting, clockTime, minutes } from '@/components/ui.tsx';
import { formatCkb } from '@/lib/money.ts';
import type { Receipt } from '@/lib/orders.ts';

const states = { open: 'Not held', held: 'Held', returned: 'Returned to customer', paid: 'Paid to restaurant', failed: 'Never taken' };
const confirmedBy = { code: 'Confirmed by code', customer: 'Confirmed by customer', rider: 'Confirmed by rider' };
const cancelled = { cutoff: 'Did not arrive in time', restaurant: 'Cancelled by restaurant', payment_failed: 'Payment could not be held' };

export default function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { order, linkError, offline } = useOrder<Receipt>(use(params).id, '/receipt');
  if (!order || linkError) return <Waiting linkError={linkError} offline={offline} />;
  return (
    <Shell order={order} offline={offline}>
      <h1>Receipt</h1>
      <p>{order.item} from {order.restaurant}</p>
      <dl className="sums">
        {order.promisedAt && <div><dt>Promised by</dt><dd>{clockTime(order.promisedAt)}</dd></div>}
        {order.arrivalAt && <div><dt>Arrived</dt><dd>{clockTime(order.arrivalAt)}</dd></div>}
        {order.arrivalAt && <div><dt>Late by</dt><dd>{order.lateMinutes ? minutes(order.lateMinutes) : 'On time'}</dd></div>}
        {order.arrivalMethod && <div><dt>Arrival</dt><dd>{confirmedBy[order.arrivalMethod as keyof typeof confirmedBy]}</dd></div>}
        {order.endReason && <div><dt>Result</dt><dd>{cancelled[order.endReason as keyof typeof cancelled]}</dd></div>}
        <div><dt>Returned to customer</dt><dd>{formatCkb(order.returned)}</dd></div>
        <div><dt>Paid to restaurant</dt><dd>{formatCkb(order.paid)}</dd></div>
        <div><dt>Order total</dt><dd>{formatCkb(order.total)}</dd></div>
      </dl>
      {!order.finished && <p role="status">Moving the last pieces…</p>}
      {order.endReason !== 'payment_failed' && <Stubs order={order} />}
      <details>
        <summary>Payment proof</summary>
        <p>{order.simulated
          ? 'These payments were simulated. The hashes below do not exist on any network.'
          : 'Each part was its own hold invoice on Fiber testnet. Status is what the two nodes reported.'}</p>
        <ul className="proof">
          {order.parts.map((part) => (
            <li key={part.hash}>
              <strong>{part.type === 'main' ? 'Main payment' : `Late piece ${part.position}`}</strong>, {formatCkb(part.amount)}: {states[part.state]}<br />
              Invoice {part.invoiceStatus ?? 'not created'}, payment {part.paymentStatus ?? 'not sent'}<br />
              <code>{part.hash}</code>
            </li>
          ))}
        </ul>
      </details>
    </Shell>
  );
}
