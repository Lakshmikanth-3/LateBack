'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { createOrder } from '@/components/client.ts';
import { saveDemo } from '@/components/demo.tsx';
import { ExamplePicker } from '@/components/examples.tsx';
import type { Example } from '@/components/examples.tsx';
import { Problem, Shell } from '@/components/ui.tsx';
import { formatCkb, parseCkb, splitGuarantee } from '@/lib/money.ts';
import { MAX_PRICE, MAX_PROMISE, PIECES } from '@/lib/rules.ts';
import type { Unit } from '@/lib/rules.ts';
import type { Asset } from '@/lib/money.ts';

export default function NewOrder() {
  const router = useRouter();
  const [form, setForm] = useState({ seller: '', item: '', price: '', promise: '30', guarantee: '' });
  const [unit, setUnit] = useState<Unit>('minute');
  const [asset, setAsset] = useState<Asset>('CKB');
  const [coins, setCoins] = useState<Asset[]>(['CKB']);
  useEffect(() => { // offer a coin only when its Fiber channel is open
    fetch('/api/network').then((r) => r.json()).then((body: { channels?: { asset: Asset; ready: boolean }[] }) =>
      setCoins(['CKB', ...(body.channels ?? []).filter((c) => c.ready && c.asset !== 'CKB').map((c) => c.asset)])).catch(() => {});
  }, []);
  const [example, setExample] = useState<Example | null>(null);
  const [fast, setFast] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (name: keyof typeof form) => (event: { target: { value: string } }) => setForm({ ...form, [name]: event.target.value });
  const total = parseCkb(form.price);
  const guarantee = parseCkb(form.guarantee);
  const ready = total !== null && guarantee !== null && guarantee >= PIECES && guarantee < total && total <= MAX_PRICE * 100_000_000;
  const tenLate = ready ? splitGuarantee(guarantee, PIECES).slice(0, 10).reduce((a, b) => a + b, 0) : 0;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (total === null || guarantee === null) return setError('Enter the price and guarantee as numbers, like 50 or 12.5.');
    if (total > MAX_PRICE * 100_000_000) return setError(`The price can be at most ${MAX_PRICE} ${asset} in this test version.`);
    setBusy(true);
    setError('');
    try {
      const order = await createOrder({ seller: form.seller, item: form.item, total, guarantee, promiseMinutes: Number(form.promise), unit, asset, fast });
      if (fast) saveDemo(order);
      router.push(order.links.seller);
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };
  return (
    <Shell title="New order">
      <h1>New order</h1>
      <p>You’ll get one link for your customer and one for whoever does the job.</p>
      <div className="start">
        <p className="caption">Start from an example, or fill it in yourself.</p>
        <ExamplePicker value={example} onPick={(pick) => {
          setExample(pick);
          setUnit(pick.unit);
          setForm({ seller: pick.seller, item: pick.item, price: '50', promise: String(pick.promise), guarantee: '10' });
        }} />
      </div>
      <form onSubmit={submit}>
        <label>Your business name<input value={form.seller} onChange={set('seller')} maxLength={60} required /></label>
        <label>What are you promising?<small>A visit, a repair, a parcel, a finished job.</small>
          <input value={form.item} onChange={set('item')} maxLength={80} required /></label>
        {coins.length > 1 && <fieldset>
          <legend>Paid in<small>RUSD is a test US-dollar stablecoin on CKB, so the price does not change with the CKB price.</small></legend>
          <select aria-label="Coin" value={asset} onChange={(event) => setAsset(event.target.value as Asset)}>
            {coins.map((coin) => <option key={coin} value={coin}>{coin === 'RUSD' ? 'RUSD (stablecoin)' : coin}</option>)}
          </select>
        </fieldset>}
        <label>Price in {asset}<small>Up to {MAX_PRICE} {asset} in this test version.</small><input value={form.price} onChange={set('price')} inputMode="decimal" required /></label>
        <fieldset>
          <legend>Done within<small>Counted from when the customer’s payment is held. Up to 3 hours in minutes, or 7 days in hours.</small></legend>
          <div className="within">
            <input aria-label="Promised time" value={form.promise} onChange={set('promise')} type="number" min={1} max={MAX_PROMISE[unit]} required />
            <select aria-label="Minutes or hours" value={unit} onChange={(event) => setUnit(event.target.value as Unit)}>
              <option value="minute">minutes</option><option value="hour">hours</option>
            </select>
          </div>
        </fieldset>
        <label>Late guarantee in {asset}<small>The most you give back if you are up to 60 {unit}s late.</small>
          <input value={form.guarantee} onChange={set('guarantee')} inputMode="decimal" required /></label>
        <div className="preview" aria-live="polite">{ready
          ? <p><strong>If you are 10 {unit}s late, you return {formatCkb(tenLate, asset)}.</strong> If you are more than 60 {unit}s late, the customer gets everything back.</p>
          : <p>Enter a price and a smaller guarantee to see what being late costs.</p>}</div>
        <label className="check"><input type="checkbox" checked={fast} onChange={(event) => setFast(event.target.checked)} /><span>Fast demo<br /><small>{unit === 'hour' ? 'Hours' : 'Minutes'} pass in seconds, and you can play all three people.</small></span></label>
        <Problem text={error} />
        <button disabled={busy}>{busy ? 'Creating…' : 'Create order link'}</button>
      </form>
    </Shell>
  );
}
