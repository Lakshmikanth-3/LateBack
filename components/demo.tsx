'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { OrderView } from '@/lib/orders.ts';

export type Links = Record<'seller' | 'customer' | 'staff', string>;
type Demo = { id: string; links: Links };
const KEY = 'lateback-demo';

/** Remembers the three links in this browser tab only, for someone trying the demo alone. */
export const saveDemo = (demo: Demo) => sessionStorage.setItem(KEY, JSON.stringify(demo));

/** The demo started in this tab. With an id, only if it is that order. */
export function useDemo(id?: string): Demo | null {
  const [demo, setDemo] = useState<Demo | null>(null);
  useEffect(() => {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Demo | null;
    setDemo(saved && (!id || saved.id === id) ? saved : null);
  }, [id]);
  return demo;
}

function nextStep({ state, role, unit }: OrderView, onReceipt: boolean): string {
  if (onReceipt) return 'This shows where every part of the money went.';
  if (state === 'Created') return role === 'customer' ? 'Press “Hold payment” to start the clock.' : 'Next, switch to Customer and hold the payment.';
  if (state === 'Holding') return 'Holding the payment. This takes a few seconds.';
  if (state === 'Active') return role === 'staff' ? 'Finish now to be on time, or wait until you’re late to see money go back.' : 'Let the timer run out to see money come back, or switch to Staff to finish on time.';
  if (state === 'Late') return role === 'staff' ? 'Use the customer’s code to confirm it’s done.' : `It’s late, so money comes back every ${unit}. Switch to Staff to finish the job.`;
  if (state === 'ArrivalClaimed') return role === 'customer' ? 'Say whether it’s done.' : 'Switch to Customer to answer.';
  return 'That’s the whole order. Open the receipt to see where the money went.';
}

/** Lets one person play the seller, the customer and the seller's staff without juggling tabs. */
export function DemoBar({ order }: { order: OrderView }) {
  const onReceipt = usePathname().startsWith('/receipt');
  const demo = useDemo(order.id);
  if (!demo) return null;
  return (
    <nav className="demo" aria-label="Demo views">
      <p><strong>You’re playing all three people.</strong> {nextStep(order, onReceipt)}</p>
      <div>
        {(['seller', 'customer', 'staff'] as const).map((role) => (
          <Link key={role} href={demo.links[role]} aria-current={role === order.role ? 'page' : undefined}>{role[0].toUpperCase() + role.slice(1)}</Link>
        ))}
      </div>
    </nav>
  );
}
