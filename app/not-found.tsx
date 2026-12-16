import Link from 'next/link';
import { Shell } from '@/components/ui.tsx';

export default function NotFound() {
  return (
    <Shell title="Page not found">
      <h1>We can’t find that page</h1>
      <p>The address may be wrong or cut short. Order links are long, so copy the whole link.</p>
      <Link className="button" href="/">Go to the home page</Link>
    </Shell>
  );
}
