import type { Asset } from '../money.ts';

/** RUSD, the test stablecoin on CKB testnet (an xUDT token). It is on both nodes' whitelist in each node's config.yml. */
export const RUSD_SCRIPT = {
  code_hash: '0x1142755a044bf2ee358cba9f2da187ce928c91cd4dc8692ded0337efa677d21a',
  hash_type: 'type',
  args: '0x878fcc6f1f08d48e87bb1c3b3d5083f23f8a39c5d5c764f253b55b998526439b',
};

/** Extra invoice fields for a coin. CKB needs none. */
export const udtFields = (asset: Asset) => (asset === 'RUSD' ? { udt_type_script: RUSD_SCRIPT } : {});
export const assetOf = (udt: { args: string } | null | undefined): Asset | null =>
  !udt ? 'CKB' : udt.args === RUSD_SCRIPT.args ? 'RUSD' : null;
