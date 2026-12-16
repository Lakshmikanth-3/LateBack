import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font' });

export const metadata: Metadata = {
  title: 'LateBack',
  description: 'On time, or your money comes back every minute.',
};
export const viewport: Viewport = { themeColor: '#ffc928' };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" className={archivo.variable}><body>{children}</body></html>;
}
