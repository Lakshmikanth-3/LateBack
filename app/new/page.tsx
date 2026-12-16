'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { createOrder } from '@/components/client.ts';
import { saveDemo } from '@/components/demo.tsx';
import { Problem, Shell } from '@/components/ui.tsx';
import { formatCkb, parseCkb, splitGuarantee } from '@/lib/money.ts';
import { PIECES } from '@/lib/rules.ts';

export default function NewOrder() {
  const router = useRouter();
  const [form, setForm] = useState({ item: '', price: '', minutes: '30', guarantee: '' });
  const [fast, setFast] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (name: keyof typeof form) => (event: { target: { value: string } }) => setForm({ ...form, [name]: event.target.value });
  const total = parseCkb(form.price);
  const guarantee = parseCkb(form.guarantee);
  const ready = total !== null && guarantee !== null && guarantee >= PIECES && guarantee < total;
  const tenLate = ready ? splitGuarantee(guarantee, PIECES).slice(0, 10).reduce((a, b) => a + b, 0) : 0;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (total === null || guarantee === null) return setError('Enter the price and guarantee as numbers, like 50 or 12.5.');
    setBusy(true);
    setError('');
    try {
      const order = await createOrder({ item: form.item, total, guarantee, promiseMinutes: Number(form.minutes), fast });
      if (fast) saveDemo(order);
      router.push(order.links.restaurant);
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };
  return (
    <Shell title="New order">
      <h1>New order</h1>
      <p>You’ll get one link for your customer and one for your rider.</p>
      <button type="button" className="quiet" onClick={() => setForm({ item: 'Chicken biryani', price: '50', minutes: '30', guarantee: '10' })}>Fill in an example</button>
      <form onSubmit={submit}>
        <label>What are you delivering?<input value={form.item} onChange={set('item')} maxLength={80} required /></label>
        <label>Price in CKB<input value={form.price} onChange={set('price')} inputMode="decimal" required /></label>
        <label>Promised time, in minutes<small>Counted from when the customer’s payment is held.</small>
          <input value={form.minutes} onChange={set('minutes')} type="number" min={1} max={180} required /></label>
        <label>Late guarantee in CKB<small>The most you give back if you are up to 60 minutes late.</small>
          <input value={form.guarantee} onChange={set('guarantee')} inputMode="decimal" required /></label>
        <div className="preview" aria-live="polite">{ready
          ? <p><strong>If you are 10 minutes late, you return {formatCkb(tenLate)}.</strong> If you are more than 60 minutes late, the customer gets everything back.</p>
          : <p>Enter a price and a smaller guarantee to see what being late costs.</p>}</div>
        <label className="check"><input type="checkbox" checked={fast} onChange={(event) => setFast(event.target.checked)} /><span>Fast demo<br /><small>Minutes pass in seconds, and you can play all three people.</small></span></label>
        <Problem text={error} />
        <button disabled={busy}>{busy ? 'Creating…' : 'Create order link'}</button>
      </form>
    </Shell>
  );
}
