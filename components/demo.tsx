'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { OrderView } from '@/lib/orders.ts';

export type Links = Record<'restaurant' | 'customer' | 'rider', string>;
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

function nextStep({ state, role }: OrderView, onReceipt: boolean): string {
  if (onReceipt) return 'This shows where every part of the money went.';
  if (state === 'Created') return role === 'customer' ? 'Press “Hold payment” to start the clock.' : 'Next, switch to Customer and hold the payment.';
  if (state === 'Holding') return 'Holding the payment. This takes a few seconds.';
  if (state === 'Active') return role === 'rider' ? 'Arrive now to be on time, or wait until you’re late to see money go back.' : 'Let the timer run out to see money come back, or switch to Rider to arrive on time.';
  if (state === 'Late') return role === 'rider' ? 'Use the customer’s code to confirm you have arrived.' : 'It’s late, so money is coming back. Switch to Rider to deliver the food.';
  if (state === 'ArrivalClaimed') return role === 'customer' ? 'Say whether your food is here.' : 'Switch to Customer to answer the rider.';
  return 'That’s the whole order. Open the receipt to see where the money went.';
}

/** Lets one person play the restaurant, the customer and the rider without juggling tabs. */
export function DemoBar({ order }: { order: OrderView }) {
  const onReceipt = usePathname().startsWith('/receipt');
  const demo = useDemo(order.id);
  if (!demo) return null;
  return (
    <nav className="demo" aria-label="Demo views">
      <p><strong>You’re playing all three people.</strong> {nextStep(order, onReceipt)}</p>
      <div>
        {(['restaurant', 'customer', 'rider'] as const).map((role) => (
          <Link key={role} href={demo.links[role]} aria-current={role === order.role ? 'page' : undefined}>{role[0].toUpperCase() + role.slice(1)}</Link>
        ))}
      </div>
    </nav>
  );
}
