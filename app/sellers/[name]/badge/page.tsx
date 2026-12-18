'use client';
import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { usePoll } from '@/components/pages.tsx';
import { Logo, Qr } from '@/components/ui.tsx';
import type { sellerProfile } from '@/lib/stats.ts';

type Profile = ReturnType<typeof sellerProfile>;

/** A printable poster: the seller's promise, their live on-time record and a QR code to check it. */
export default function Badge({ params }: { params: Promise<{ name: string }> }) {
  const { name } = use(params);
  const seller = decodeURIComponent(name);
  const { data } = usePoll<Profile>(`/api/sellers/${name}`, 30_000);
  const [record, setRecord] = useState('');
  useEffect(() => { setRecord(`${window.location.origin}/sellers/${name}`); document.title = `${seller}: trust badge | LateBack`; }, [name, seller]);
  const rate = data && data.finished ? Math.round((data.onTime / data.finished) * 100) : null;
  return (
    <div className="badge-page">
      <section className="badge" aria-label={`${seller} trust badge`}>
        <p className="badge-brand"><Logo />LateBack</p>
        <h1>{seller}</h1>
        <p className="badge-promise">On time, or your money comes back <strong>by itself</strong>.</p>
        {rate !== null && <p className="badge-record"><strong>{rate}%</strong> on time across {data!.finished} orders{data!.demo ? ' (test network)' : ''}</p>}
        {record && <Qr text={record} label={`QR code: ${seller}'s on-time record`} />}
        <p className="caption">Scan to see every order and how its payment settled.</p>
      </section>
      <div className="badge-actions">
        <button type="button" onClick={() => window.print()}>Print this badge</button>
        <Link className="button quiet" href={`/sellers/${name}`}>Back to the record</Link>
      </div>
    </div>
  );
}
