import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { config } from './config.ts';

export type Role = 'seller' | 'customer' | 'staff';

// The names these roles had in the first release. Links already sent out depend on them.
const tokenNames: Record<Role, string> = { seller: 'restaurant', customer: 'customer', staff: 'rider' };

const mac = (text: string) => createHmac('sha256', config.secret).update(text).digest();
const encryptionKey = () => mac('lateback:encryption');

export const newOrderId = () => randomBytes(12).toString('base64url');

/** Link tokens and the arrival code are derived from the server secret, so they are never stored. */
export const roleToken = (orderId: string, role: Role) => mac(`token:${tokenNames[role]}:${orderId}`).toString('base64url');

export function arrivalCode(orderId: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 symbols, no look-alikes
  return Array.from(mac(`arrival:${orderId}`).subarray(0, 10), (byte) => alphabet[byte % 32]).join('');
}

export function same(a: string, b: string): boolean {
  const hash = (text: string) => createHash('sha256').update(text).digest();
  return timingSafeEqual(hash(a), hash(b));
}

export function newPreimage() {
  const preimage = randomBytes(32);
  return { hash: `0x${createHash('sha256').update(preimage).digest('hex')}`, encrypted: encrypt(preimage) };
}

function encrypt(data: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const body = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
}

export function decryptPreimage(stored: string): string {
  const raw = Buffer.from(stored, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return `0x${Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('hex')}`;
}
