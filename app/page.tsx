'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { createOrder } from '@/components/client.ts';
import { saveDemo, useDemo } from '@/components/demo.tsx';
import { SandTimer } from '@/components/sand-timer.tsx';
import { Logo, Problem } from '@/components/ui.tsx';
import { SHANNONS, formatCkb } from '@/lib/money.ts';
import { CUTOFF_MINUTES, PIECES, piecesToReturn } from '@/lib/rules.ts';

const PRICE = 50 * SHANNONS;
const GUARANTEE = 10 * SHANNONS;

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
  { title: 'Returned by the minute', text: 'Each full minute late sends one part back.', dots: [8, 7, 7, 6, 5, 5, 4, 3, 3, 2, 1, 1] },
  { title: 'A clear limit', text: 'The restaurant chooses the most it can lose if food arrives within the hour.', dots: [2, 3, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5] },
  { title: 'A receipt with proof', text: 'See where every part went, and the payment record behind it.', dots: [8, 0, 8, 8, 0, 8, 0, 8, 8, 8, 0, 8] },
];

const steps = [
  { time: '7:30 PM', title: 'You order. Your money is held.', text: 'The restaurant can see it is there, but can’t take it yet.' },
  { time: '8:01 PM', title: 'It’s late. A piece comes back.', text: 'Another piece follows every minute. You don’t call, complain or fill in a form.' },
  { time: '8:12 PM', title: 'Food arrives. The clock stops.', text: 'The rider scans your code. You keep the 12 pieces that came back, and the restaurant gets the rest.' },
];

const questions = [
  ['What if the food never comes?', 'If it is more than 60 minutes late, the whole payment comes back to you.'],
  ['What if I forget to show my code?', 'The rider taps “I’ve arrived” and the clock pauses. You have 5 minutes to say whether your food is there. No answer counts as yes.'],
  ['Who decides when the money moves?', 'LateBack’s server does, using its own clock. That means you are trusting it to be honest and online. Reducing that trust is on our roadmap.'],
  ['What holds the money?', 'Fiber, a payment network that can lock a payment and then release or cancel it. A late piece never reaches the restaurant, so there is nothing to refund.'],
  ['Is this real money?', 'No. This is a test version. It uses test money with no real value, and a demo wallet pays for the customer.'],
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

function Steps() {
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
      <ol ref={list}>
        {steps.map((step, i) => (
          <li key={step.time} data-step={i} data-active={i === active}>
            <p className="eyebrow">{step.time}</p>
            <h2>{step.title}</h2>
            <p>{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function TryTimer() {
  const [late, setLate] = useState(12);
  const over = late > CUTOFF_MINUTES;
  const pieces = over ? PIECES : piecesToReturn(0, late, 1);
  const back = over ? PRICE : (GUARANTEE / PIECES) * pieces;
  return (
    <section className="play" id="try">
      <div>
        <p className="eyebrow">Try it</p>
        <h2>Time runs out.<br /><span>Money runs back.</span></h2>
        <label className="slide">
          <span>{over ? 'Over 60 minutes late' : late ? `${late} ${late === 1 ? 'minute' : 'minutes'} late` : 'On time'}</span>
          <input type="range" min={0} max={CUTOFF_MINUTES + 1} value={late} onChange={(event) => setLate(Number(event.target.value))} />
        </label>
        <dl className="sums" aria-live="polite">
          <div><dt>Back to the customer</dt><dd className="back">{formatCkb(back)}</dd></div>
          <div><dt>Paid to the restaurant</dt><dd>{formatCkb(PRICE - back)}</dd></div>
        </dl>
        <p className="caption">Example: a {formatCkb(PRICE)} order with a {formatCkb(GUARANTEE)} late guarantee.</p>
      </div>
      <SandTimer className="play-timer" level={1 - pieces / PIECES} flowing={late > 0 && pieces < PIECES} color="#15171a" accent="#d93407" grid={8}
        label={`Sand timer with ${PIECES - pieces} of ${PIECES} late pieces left`} />
    </section>
  );
}

export default function Home() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const demo = async () => {
    setBusy(true);
    setError('');
    try {
      const order = await createOrder({ item: 'Chicken biryani', total: PRICE, guarantee: GUARANTEE, promiseMinutes: 10, fast: true });
      saveDemo(order);
      router.push(order.links.restaurant);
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
      <button onClick={demo} disabled={busy}>{busy ? 'Making a sample order…' : 'Try the demo'}</button>
      <Link className="button quiet" href="/new">Create an order</Link>
    </div>
  );
  return (
    <div className="home" id="top">
      <Menu />
      <section className="hero" onPointerMove={glow}>
        <SandTimer className="hero-timer" accent="#ff5a2b" grid={7} />
        <h1>On time, or your money comes back <span>every minute.</span></h1>
        <div className="pitch">
          <p className="fact">12 minutes late<strong>{formatCkb((GUARANTEE / PIECES) * 12)} <span>back</span></strong></p>
          <p>For restaurants that deliver their own food.</p>
          {actions}
          <p className="caption">{running ? <Link href={running.links.restaurant}>Go back to your demo order</Link> : 'The demo takes about a minute. No sign-up, no real money.'}</p>
          <Problem text={error} />
        </div>
        <p className="wordmark" aria-label="LateBack">LATEBACK</p>
      </section>

      <div className="dark">
        <section className="features">
          <div className="lead">
            <h2>A promise that pays you back.<br /><span>Without asking.</span></h2>
            <p>When food is late, you usually have to complain, then wait and hope. LateBack agrees the cost of being late before you pay, and returns it while you wait.</p>
            <a className="button quiet" href="#how">See one late order</a>
          </div>
          {features.map((feature, i) => (
            <article key={feature.title}>
              <div><h3>{feature.title}</h3><p>{feature.text}</p><small>0{i + 1}</small></div>
              <Dots columns={feature.dots} />
            </article>
          ))}
        </section>
        <Steps />
      </div>

      <TryTimer />

      <section className="faq" id="questions">
        <h2>Questions</h2>
        <div className="card">
          {questions.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
        </div>
        <aside className="nudge">
          <h3>Rather see it?</h3>
          <p>Play the restaurant, the customer and the rider in one order. Be late on purpose.</p>
          <button disabled={busy} onClick={demo}>Try the demo</button>
        </aside>
      </section>

      <footer className="end">
        <h2><span>Dinner is on its way.</span><br />Or your money is.</h2>
        {actions}
        <nav className="links" aria-label="Footer">{sections.map(([id, name]) => <a key={id} href={`#${id}`}>{name}</a>)}<a href="#top">Back to top</a></nav>
        <p className="bar"><span>LateBack</span><span>Test version. No real money.</span></p>
      </footer>
    </div>
  );
}
