import { FiberRejected } from './types.ts';
import { udtFields } from './assets.ts';
import type { Fiber, InvoiceStatus, NewHold, PaymentStatus } from './types.ts';

const hex = (value: number) => `0x${value.toString(16)}`;
// The incoming payment must outlive the invoice, so an expired hold is returned off-chain
// instead of reaching its on-chain deadline. Fiber accepts 160 minutes to 14 days.
const HOUR_MS = 60 * 60 * 1000;
const MAX_EXPIRY_MS = 14 * 24 * HOUR_MS;
const paymentExpiry = (invoiceMs: number) => Math.max(24 * HOUR_MS, invoiceMs + 12 * HOUR_MS);

export async function rpc<T>(url: string, method: string, params: unknown[] = []): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`${method}: node replied with HTTP ${response.status}`);
  const body = (await response.json()) as { result?: T; error?: { message: string } };
  if (body.error) throw new FiberRejected(`${method}: ${body.error.message}`);
  return body.result as T;
}

async function orNull<T>(call: Promise<T>): Promise<T | null> {
  try {
    return await call;
  } catch (error) {
    if (error instanceof FiberRejected && /not found/i.test(error.message)) return null;
    throw error;
  }
}

/** Talks to two real fnn nodes. Written against Fiber v0.10.1. */
export class RpcFiber implements Fiber {
  readonly customer: string;
  readonly seller: string;
  constructor(customer: string, seller: string) {
    this.customer = customer;
    this.seller = seller;
  }

  private readInvoice(hash: string) {
    return orNull(rpc<{ status: InvoiceStatus; invoice_address: string }>(this.seller, 'get_invoice', [{ payment_hash: hash }]));
  }
  async createHold({ hash, amount, expirySeconds, description, asset = 'CKB' }: NewHold) {
    const finalExpiry = paymentExpiry(expirySeconds * 1000);
    if (finalExpiry >= MAX_EXPIRY_MS) throw new FiberRejected('hold is too long');
    await rpc(this.seller, 'new_invoice', [{
      amount: hex(amount), currency: 'Fibt', description, payment_hash: hash,
      hash_algorithm: 'sha256', expiry: hex(expirySeconds), final_expiry_delta: hex(finalExpiry), ...udtFields(asset),
    }]);
  }
  async invoice(hash: string) { return (await this.readInvoice(hash))?.status ?? null; }
  async payment(hash: string): Promise<PaymentStatus | null> {
    const payment = await orNull(rpc<{ status: string }>(this.customer, 'get_payment', [{ payment_hash: hash }]));
    if (!payment) return null;
    return payment.status === 'Success' ? 'succeeded' : payment.status === 'Failed' ? 'failed' : 'pending';
  }
  async pay(hash: string) {
    const invoice = await this.readInvoice(hash);
    if (!invoice) throw new FiberRejected('invoice not found');
    await rpc(this.customer, 'send_payment', [{ invoice: invoice.invoice_address }]);
  }
  async cancel(hash: string) { await rpc(this.seller, 'cancel_invoice', [{ payment_hash: hash }]); }
  async settle(hash: string, preimage: string) {
    await rpc(this.seller, 'settle_invoice', [{ payment_hash: hash, payment_preimage: preimage }]);
  }
}
