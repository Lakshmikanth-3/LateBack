import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';

if (existsSync('.env')) console.log('.env already exists; nothing changed.');
else {
  writeFileSync('.env', `# Protects payment secrets and links. Never share or commit it. Changing it breaks open orders.
LATEBACK_SECRET=${randomBytes(32).toString('hex')}
# simulated = no Fiber nodes needed. testnet = real holds on Fiber testnet.
FIBER_MODE=simulated
FIBER_CUSTOMER_RPC=http://127.0.0.1:8227
FIBER_RESTAURANT_RPC=http://127.0.0.1:8237
FIBER_SECRET_KEY_PASSWORD=${randomBytes(16).toString('hex')}
RESTAURANT_NAME=Sample Kitchen
FAST_MINUTE_MS=3000
MAX_PRICE_CKB=100
`, { mode: 0o600 });
  console.log('Created .env');
}
