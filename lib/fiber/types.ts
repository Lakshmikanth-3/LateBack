import type { Asset } from '../money.ts';

export type InvoiceStatus = 'Open' | 'Received' | 'Paid' | 'Cancelled' | 'Expired';
export type PaymentStatus = 'pending' | 'succeeded' | 'failed';
export type NewHold = { hash: string; amount: number; expirySeconds: number; description: string; asset?: Asset };

/** The only Fiber actions LateBack needs. The seller node owns invoices; the customer node pays. */
export interface Fiber {
  createHold(hold: NewHold): Promise<void>;
  invoice(hash: string): Promise<InvoiceStatus | null>;
  pay(hash: string): Promise<void>;
  payment(hash: string): Promise<PaymentStatus | null>;
  cancel(hash: string): Promise<void>;
  settle(hash: string, preimage: string): Promise<void>;
}

/** The node answered and said no. Any other error (timeout, refused) leaves the outcome unknown. */
export class FiberRejected extends Error {}
