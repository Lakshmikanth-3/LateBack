'use client';
import Link from 'next/link';
import { Shell } from '@/components/ui.tsx';

export default function Business() {
  return (
    <Shell title="For businesses">
      <div className="prose">
        <h1>Win customers with a promise you back with money</h1>
        <p>Anyone can say “ready by 5”. With LateBack, your customer’s payment is held until the job is done, and if you’re late, a little of it goes back to them by itself. New customers stop wondering whether your time is real. They can see that it is.</p>

        <h2>Who it’s for</h2>
        <ul>
          <li><strong>Repair shops and home services:</strong> “Technician at your door by 11.”</li>
          <li><strong>Local couriers:</strong> “Delivered by 6 PM today.”</li>
          <li><strong>Tailors and print shops:</strong> “Ready on Friday.”</li>
          <li><strong>Freelancers:</strong> “Design delivered in 48 hours.”</li>
          <li><strong>Kitchens that deliver:</strong> “At your door in 40 minutes.”</li>
        </ul>

        <h2>Set up in 3 steps</h2>
        <ol className="flow">
          <li><span><strong>Create an order.</strong> Price, promised time, and how much you’ll give back if you’re late. Five fields, no account.</span></li>
          <li><span><strong>Send the link</strong> on WhatsApp or anywhere. Your customer holds the payment from their phone browser. Nobody installs an app.</span></li>
          <li><span><strong>Finish the job</strong> and scan the customer’s code. You’re paid at once: everything if on time, the rest if late.</span></li>
        </ol>

        <h2>What it costs you</h2>
        <dl className="sums">
          <div><dt>During the pilot</dt><dd>Free</dd></div>
          <div><dt>After the pilot (planned)</dt><dd>1% of what you receive</dd></div>
          <div><dt>When you’re late</dt><dd>Only the guarantee you chose</dd></div>
        </dl>
        <p className="caption">You set the late guarantee yourself, for example 10% of the price. Being very late (60 minutes or hours past the promise) returns the whole price, the same as not doing the job.</p>

        <h2>Why customers will trust it</h2>
        <ul>
          <li>The money is held on Fiber, a payment network on the CKB blockchain, not by you and not by an app’s refund desk.</li>
          <li>Returns happen automatically for each late minute or hour. There’s nothing to claim.</li>
          <li>Your <strong>public on-time record</strong> is built from how your payments settled, so nobody can fake it.</li>
          <li>A printable <strong>trust badge</strong> with a QR code shows that record on your counter, van or quote.</li>
        </ul>

        <h2>Honest limits today</h2>
        <p>This is a test version on Fiber’s test network: the money has no real value, and the customer’s wallet is a demo wallet we run. Prices are in CKB, with the RUSD stablecoin built and coming next. Longest promise: 7 days.</p>

        <div className="stack">
          <Link className="button" href="/new">Create your first order</Link>
          <Link className="button quiet" href="/sellers/Sample%20Repairs/badge">See a sample trust badge</Link>
          <Link className="button quiet" href="/how">How it works on Fiber</Link>
        </div>
      </div>
    </Shell>
  );
}
