/** Amounts are whole base units: shannons for CKB (1 CKB = 100,000,000), and RUSD also has 8 decimals. Safe for browsers and server. */
export type Asset = 'CKB' | 'RUSD';
export const ASSETS: Asset[] = ['CKB', 'RUSD'];
export const SHANNONS = 100_000_000;

/** Parse a decimal string without floating point. Returns null if it is not a valid amount. */
export function parseCkb(text: string): number | null {
  const match = /^(\d{1,7})(?:\.(\d{1,8}))?$/.exec(text.trim());
  if (!match) return null;
  return Number(match[1]) * SHANNONS + Number((match[2] ?? '').padEnd(8, '0'));
}

export function formatCkb(shannons: number, asset: Asset = 'CKB'): string {
  const whole = Math.floor(shannons / SHANNONS);
  const rest = String(shannons % SHANNONS).padStart(8, '0').replace(/0+$/, '');
  return `${whole.toLocaleString('en-US')}${rest ? `.${rest}` : ''} ${asset}`;
}

/** Split exactly: leftover shannons go one each to the earliest pieces. */
export function splitGuarantee(guarantee: number, pieces: number): number[] {
  const base = Math.floor(guarantee / pieces);
  const extra = guarantee % pieces;
  return Array.from({ length: pieces }, (_, i) => base + (i < extra ? 1 : 0));
}
