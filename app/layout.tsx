import type { Metadata, Viewport } from 'next';
import { Host_Grotesk } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const grotesk = Host_Grotesk({ subsets: ['latin'], variable: '--font' });

export const metadata: Metadata = {
  title: 'LateBack',
  description: 'On time, or your money comes back every minute.',
};
export const viewport: Viewport = { themeColor: '#4d5155' };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" className={grotesk.variable}><body>{children}</body></html>;
}
