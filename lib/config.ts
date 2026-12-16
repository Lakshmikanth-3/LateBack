import { existsSync } from 'node:fs';

// Next.js loads .env itself; the worker, scripts and tests rely on this.
if (!process.env.LATEBACK_SECRET && existsSync('.env')) process.loadEnvFile('.env');

export type FiberMode = 'testnet' | 'simulated';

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
  fiberMode: (process.env.FIBER_MODE === 'testnet' ? 'testnet' : 'simulated') as FiberMode,
  customerRpc: process.env.FIBER_CUSTOMER_RPC ?? 'http://127.0.0.1:8227',
  restaurantRpc: process.env.FIBER_RESTAURANT_RPC ?? 'http://127.0.0.1:8237',
  restaurantName: process.env.RESTAURANT_NAME ?? 'Sample Kitchen',
  fastMinuteMs: int('FAST_MINUTE_MS', 3000),
  maxPriceCkb: int('MAX_PRICE_CKB', 100),
  // Fiber allows 125 payments in flight per channel; 5 orders x 21 parts = 105.
  maxOpenOrders: int('MAX_OPEN_ORDERS', 5),
};
