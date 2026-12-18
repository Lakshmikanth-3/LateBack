import { existsSync } from 'node:fs';
import { MAX_PRICE } from './rules.ts';

// Next.js loads .env itself; the worker, scripts and tests rely on this.
if (!process.env.LATEBACK_SECRET && existsSync('.env')) process.loadEnvFile('.env');

const int = (name: string, fallback: number) => {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error(`${name} must be a positive whole number`);
  return value;
};

export const config = {
  get secret() {
    const secret = process.env.LATEBACK_SECRET ?? '';
    if (!/^[0-9a-f]{64}$/i.test(secret)) throw new Error('LATEBACK_SECRET is missing. Run "npm run setup" first.');
    return Buffer.from(secret, 'hex');
  },
  dbPath: process.env.LATEBACK_DB ?? 'data/lateback.db',
  customerRpc: process.env.FIBER_CUSTOMER_RPC ?? 'http://127.0.0.1:8227',
  sellerRpc: process.env.FIBER_SELLER_RPC ?? 'http://127.0.0.1:8237',
  fastMinuteMs: int('FAST_MINUTE_MS', 3000),
  maxPriceCkb: int('MAX_PRICE_CKB', MAX_PRICE),
  // Fiber allows 125 payments in flight per channel; 5 orders x 21 parts = 105.
  maxOpenOrders: int('MAX_OPEN_ORDERS', 5),
  // Real-time orders can hold money for days, so a public demo keeps room for fast ones.
  maxLongOrders: int('MAX_LONG_ORDERS', 2),
};
