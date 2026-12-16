import { createHash } from 'node:crypto';
import type { Db } from '../db.ts';
import { FiberRejected } from './types.ts';
import type { Fiber, InvoiceStatus, NewHold, PaymentStatus } from './types.ts';

type Row = { amount: number; status: InvoiceStatus; expires_at: number; payment: PaymentStatus | null };

/** Stand-in for two Fiber nodes with the same accept and refuse rules. Kept in SQLite so it survives restarts. */
export class SimulatedFiber implements Fiber {
  readonly db: Db;
  readonly now: () => number;
  constructor(db: Db, now: () => number = Date.now) {
    this.db = db;
    this.now = now;
  }

  private row(hash: string): Row | undefined {
    const row = this.db.prepare('SELECT * FROM simulated_invoices WHERE payment_hash = ?').get(hash) as Row | undefined;
    if (row && this.now() >= row.expires_at && (row.status === 'Open' || row.status === 'Received')) {
      const payment = row.payment && 'failed'; // an expired hold goes back to the customer
      this.set(hash, 'Expired', payment);
      return { ...row, status: 'Expired', payment };
    }
    return row;
  }
  private need(hash: string): Row {
    const row = this.row(hash);
    if (!row) throw new FiberRejected('invoice not found');
    return row;
  }
  private set(hash: string, status: InvoiceStatus, payment: PaymentStatus | null) {
    this.db.prepare('UPDATE simulated_invoices SET status = ?, payment = ? WHERE payment_hash = ?').run(status, payment, hash);
  }

  async createHold({ hash, amount, expirySeconds }: NewHold) {
    if (this.row(hash)) throw new FiberRejected('invoice already exists');
    this.db.prepare(`INSERT INTO simulated_invoices VALUES (?, ?, 'Open', ?, NULL)`).run(hash, amount, this.now() + expirySeconds * 1000);
  }
  async invoice(hash: string) { return this.row(hash)?.status ?? null; }
  async payment(hash: string) { return this.row(hash)?.payment ?? null; }
  async pay(hash: string) {
    const row = this.need(hash);
    if (row.payment) throw new FiberRejected('payment already exists');
    if (row.status === 'Open') this.set(hash, 'Received', 'pending');
    else this.set(hash, row.status, 'failed');
  }
  async cancel(hash: string) {
    const row = this.need(hash);
    if (row.status === 'Paid') throw new FiberRejected('invoice already paid');
    if (row.status === 'Cancelled') throw new FiberRejected('invoice already cancelled');
    this.set(hash, 'Cancelled', row.payment && 'failed');
  }
  async settle(hash: string, preimage: string) {
    const row = this.need(hash);
    const actual = `0x${createHash('sha256').update(Buffer.from(preimage.slice(2), 'hex')).digest('hex')}`;
    if (actual !== hash) throw new FiberRejected('hash mismatch');
    if (row.status !== 'Received') throw new FiberRejected(`cannot settle: invoice is ${row.status}`);
    this.set(hash, 'Paid', 'succeeded');
  }
}
