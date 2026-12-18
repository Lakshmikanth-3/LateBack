'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChannelProofPanel } from '@/components/proof.tsx';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { createOrder } from '@/components/client.ts';
import { saveDemo, useDemo } from '@/components/demo.tsx';
import { ExamplePicker, GUARANTEE, PRICE, examples } from '@/components/examples.tsx';
import type { Example } from '@/components/examples.tsx';
import { SandTimer } from '@/components/sand-timer.tsx';
import { Logo, Problem, units } from '@/components/ui.tsx';
import { formatCkb } from '@/lib/money.ts';
import { CUTOFF_MINUTES, PIECES, piecesToReturn } from '@/lib/rules.ts';

/** Small dot pictures. Each number is how many of the 8 dots in that column are lit. */
function Dots({ columns }: { columns: number[] }) {
  return (
    <svg viewBox={`0 0 ${columns.length * 10} 80`} aria-hidden>
      {columns.flatMap((lit, x) => Array.from({ length: 8 }, (_, y) => (
        <circle key={`${x}-${y}`} cx={x * 10 + 5} cy={75 - y * 10} r={y < lit ? 3.6 : 0.9} style={{ animationDelay: `${x * 45 + y * 25}ms` }} className={y < lit ? 'lit' : undefined} />
      )))}
    </svg>
  );
}

const features = [
  { title: 'Held, not sent', text: 'The payment is locked in 21 parts before the clock starts.', dots: Array<number>(12).fill(7) },
  { title: 'Returned bit by bit', text: 'Each full minute late sends one part back. For longer jobs, each full hour.', dots: [8, 7, 7, 6, 5, 5, 4, 3, 3, 2, 1, 1] },
  { title: 'A clear limit', text: 'The seller agrees up front what being late will cost.', dots: [2, 3, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5] },
  { title: 'A receipt with proof', text: 'See where every part went, and the payment record behind it.', dots: [8, 0, 8, 8, 0, 8, 0, 8, 8, 8, 0, 8] },
];

const stepsFor = ({ times, held, done, unit }: Example) => [
  { time: times[0], title: 'You agree a time. Your money is held.', text: held },
  { time: times[1], title: 'It’s late. A piece comes back.', text: `Another piece follows every ${unit}. You don’t call, complain or fill in a form.` },
  { time: times[2], title: `${done} The clock stops.`, text: 'You show your code. You keep the 12 pieces that came back, and the seller gets the rest.' },
];

const questions = [
  ['What can I use it for?', 'Anything with a promised time: a visit, a repair, a parcel, a finished job. Today a promise can be up to 3 hours away counted in minutes, or up to 7 days away counted in hours.'],
  ['What if the job is never done?', 'If it is more than 60 minutes late, or 60 hours for a promise made in hours, the whole payment comes back to you.'],
  ['What if I forget to show my code?', 'The seller taps “It’s done” and the clock pauses. You have 5 minutes, or 5 hours for longer jobs, to say whether that’s true. No answer counts as yes.'],
  ['Does it judge the quality of the work?', 'No. It only checks one thing: was it done by the promised time? You confirm that with your code.'],
  ['Who decides when the money moves?', 'LateBack’s server does, using its own clock. That means you are trusting it to be honest and online. Reducing that trust is on our roadmap.'],
  ['What holds the money?', 'Fiber, a payment network that can lock a payment and then release or cancel it. A late piece never reaches the seller, so there is nothing to refund.'],
  ['Is this real money?', 'The payments are real, on Fiber’s test network. The money is test money with no value, and a demo wallet pays for the customer.'],
];

const sections = [['how', 'How it works'], ['try', 'Try it'], ['questions', 'Questions']] as const;

/** Stays on screen while you scroll and marks the section you are in. */
function Menu() {
  const [active, setActive] = useState('');
  useEffect(() => {
    const watcher = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) setActive((now) => (isIntersecting ? target.id : now === target.id ? '' : now));
    }, { rootMargin: '-45% 0px -45% 0px' });
    for (const [id] of sections) watcher.observe(document.getElementById(id)!);
    return () => watcher.disconnect();
  }, []);
  return (
    <nav className="menu" aria-label="Main">
      <a href="#top" className="home-link"><Logo /><span>LateBack</span></a>
      {sections.map(([id, name]) => <a key={id} href={`#${id}`} aria-current={active === id ? 'true' : undefined}>{name}</a>)}
      <Link className="menu-cta" href="/new">Create an order</Link>
    </nav>
  );
}

type Choice = { example: Example; onPick: (example: Example) => void };

function Steps({ example, onPick }: Choice) {
  const steps = stepsFor(example);
  const [active, setActive] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const watcher = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
    }, { rootMargin: '-45% 0px -45% 0px' });
    for (const item of list.current!.children) watcher.observe(item);
    return () => watcher.disconnect();
  }, []);
  return (
    <section className="timeline" id="how">
      <div className="ruler" aria-hidden>
        <p>{steps[active].time}</p>
        <div>{Array.from({ length: 25 }, (_, i) => <span key={i} data-on={i <= active * 12} data-mark={i % 12 === 0} />)}</div>
      </div>
      <div>
      <ExamplePicker value={example} onPick={onPick} />
      <ol ref={list}>
        {steps.map((step, i) => (
          <li key={i} data-step={i} data-active={i === active}>
            <p className="eyebrow">{step.time}</p>
            <h2>{step.title}</h2>
            <p>{step.text}</p>
          </li>
        ))}
      </ol>
      </div>
    </section>
  );
}

function TryTimer({ example, onPick }: Choice) {
  const [late, setLate] = useState(12);
  const over = late > CUTOFF_MINUTES;
  const pieces = over ? PIECES : piecesToReturn(0, late, 1);
  const back = over ? PRICE : (GUARANTEE / PIECES) * pieces;
  return (
    <section className="play" id="try">
      <div>
        <p className="eyebrow">Try it</p>
        <h2>Time runs out.<br /><span>Money runs back.</span></h2>
        <ExamplePicker value={example} onPick={onPick} />
        <label className="slide">
          <span>{example.item}: {over ? `over 60 ${example.unit}s late` : late ? `${units(late, example.unit)} late` : 'on time'}</span>
          <input type="range" min={0} max={CUTOFF_MINUTES + 1} value={late} onChange={(event) => setLate(Number(event.target.value))} />
        </label>
        <dl className="sums" aria-live="polite">
          <div><dt>Back to the customer</dt><dd className="back">{formatCkb(back)}</dd></div>
          <div><dt>Paid to the seller</dt><dd>{formatCkb(PRICE - back)}</dd></div>
        </dl>
        <p className="caption">Example: a {formatCkb(PRICE)} job with a {formatCkb(GUARANTEE)} late guarantee.</p>
      </div>
      <SandTimer className="play-timer" level={1 - pieces / PIECES} flowing={late > 0 && pieces < PIECES} color="#15171a" accent="#d93407" grid={8}
        label={`Sand timer with ${PIECES - pieces} of ${PIECES} late pieces left`} />
    </section>
  );
}

export default function Home() {
  const router = useRouter();
  const [example, setExample] = useState(examples[0]);
  const [chosen, setChosen] = useState(false);
  const pick = (next: Example) => { setExample(next); setChosen(true); };
  // Shows a different business every few seconds, until the visitor picks one or starts reading.
  useEffect(() => {
    if (chosen || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      if (window.scrollY < 100) setExample((now) => examples[(examples.indexOf(now) + 1) % examples.length]);
    }, 3500);
    return () => clearInterval(timer);
  }, [chosen]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const demo = async () => {
    setBusy(true);
    setError('');
    try {
      const order = await createOrder({ seller: example.seller, item: example.item, unit: example.unit, total: PRICE, guarantee: GUARANTEE, promiseMinutes: 10, fast: true });
      saveDemo(order);
      router.push(order.links.seller);
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };
  const running = useDemo();
  const glow = ({ currentTarget, clientX, clientY }: PointerEvent<HTMLElement>) => {
    currentTarget.style.setProperty('--x', `${clientX}px`);
    currentTarget.style.setProperty('--y', `${clientY}px`);
  };
  const actions = (
    <div className="actions">
      <button onClick={demo} disabled={busy}>{busy ? 'Creating a sample order…' : 'Try the demo'}</button>
      <Link className="button quiet" href="/new">Create an order</Link>
    </div>
  );
  return (
    <div className="home" id="top">
      <Menu />
      <section className="hero" onPointerMove={glow}>
        <SandTimer className="hero-timer" accent="#ff5a2b" grid={7} />
        <h1>On time, or your money comes back <span>by itself.</span></h1>
        <div className="pitch">
          <p className="fact">{example.item}, 12 {example.unit}s late<strong>{formatCkb((GUARANTEE / PIECES) * 12)} <span>back</span></strong></p>
          <p>For any business that promises a time.</p>
          {actions}
          <p className="caption">{running ? <Link href={running.links.seller}>Go back to your demo order</Link> : 'The demo takes about a minute. No sign-up, no real money.'}</p>
          <Problem text={error} />
        </div>
        <p className="wordmark" aria-label="LateBack">LATEBACK</p>
      </section>

      <div className="dark">
        <section className="features">
          <div className="lead">
            <h2>Every business promises a time.<br /><span>Now the payment keeps it.</span></h2>
            <p>Customers usually pay the same when a promise is broken. LateBack makes the payment follow the promise. On time, the seller gets everything. Late, the money starts coming back by itself.</p>
            <a className="button quiet" href="#how">See a promise run late</a>
          </div>
          {features.map((feature, i) => (
            <article key={feature.title}>
              <div><h3>{feature.title}</h3><p>{feature.text}</p><small>0{i + 1}</small></div>
              <Dots columns={feature.dots} />
            </article>
          ))}
        </section>
        <Steps example={example} onPick={pick} />
      </div>

      <TryTimer example={example} onPick={pick} />

      <section className="faq" id="questions">
        <h2>Questions</h2>
        <div className="card">
          {questions.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
        </div>
        <aside className="nudge">
          <h3>Rather see it?</h3>
          <p>Play the seller, the customer and the person doing the job. Be late on purpose.</p>
          <button disabled={busy} onClick={demo}>Try the demo</button>
        </aside>
      </section>

      <footer className="end">
        <h2><span>Keep the promise.</span><br />Or give the money back.</h2>
        {actions}
        <ChannelProofPanel />
        <nav className="links" aria-label="Footer">{sections.map(([id, name]) => <a key={id} href={`#${id}`}>{name}</a>)}<Link href="/business">For businesses</Link><Link href="/how">How it works on Fiber</Link><Link href="/network">Live network</Link><Link href="/orders">My orders</Link><a href="#top">Back to top</a></nav>
        <p className="bar"><span>LateBack</span><span>Test version. No real money.</span></p>
      </footer>
    </div>
  );
}
