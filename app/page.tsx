'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createOrder } from '@/components/client.ts';
import { Problem, Shell } from '@/components/ui.tsx';
import { SHANNONS } from '@/lib/money.ts';

export default function Home() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const demo = async () => {
    setBusy(true);
    setError('');
    try {
      const { links } = await createOrder({ item: 'Chicken biryani', total: 50 * SHANNONS, guarantee: 10 * SHANNONS, promiseMinutes: 10, fast: true });
      router.push(links.restaurant);
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };
  return (
    <Shell>
      <h1>On time, or your money comes back every minute.</h1>
      <p>For restaurants that deliver their own food.</p>
      <ol className="steps">
        <li>Your payment is held. The restaurant can’t touch it yet.</li>
        <li>Every late minute sends a piece back to you. No complaint needed.</li>
        <li>When the food arrives, the restaurant gets what is left.</li>
      </ol>
      <button onClick={demo} disabled={busy}>{busy ? 'Making a sample order…' : 'Try the demo'}</button>
      <Problem text={error} />
      <p>Run a restaurant? <Link href="/new">Create your own order</Link></p>
      <p className="caption">This is a test version. LateBack’s server decides when money is released or returned, so you are trusting it to be honest and online.</p>
    </Shell>
  );
}
