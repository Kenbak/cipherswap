/**
 * QR payloads for manual deposits. Amount-bearing URIs are only used where the
 * scheme is widely and consistently supported; otherwise the QR is the bare address.
 */
export function depositQrValue(opts: {
  chain: string;
  address: string;
  amount: string;
  contractAddress?: string;
  memo?: string;
}): { value: string; includesAmount: boolean } {
  const { chain, address, amount, contractAddress, memo } = opts;
  if (memo) return { value: address, includesAmount: false };
  if (chain === 'btc') return { value: `bitcoin:${address}?amount=${amount}`, includesAmount: true };
  if (chain === 'ltc') return { value: `litecoin:${address}?amount=${amount}`, includesAmount: true };
  if (chain === 'doge') return { value: `dogecoin:${address}?amount=${amount}`, includesAmount: true };
  if (chain === 'sol') {
    const spl = contractAddress ? `&spl-token=${contractAddress}` : '';
    return { value: `solana:${address}?amount=${amount}${spl}`, includesAmount: true };
  }
  return { value: address, includesAmount: false };
}

/** Splits an address into groups of 4 so users can compare it chunk by chunk. */
export function chunkAddress(address: string, size = 4): string[] {
  const out: string[] = [];
  for (let i = 0; i < address.length; i += size) out.push(address.slice(i, i + size));
  return out;
}

export function shortAddress(address: string, head = 6, tail = 4): string {
  if (address.length <= head + tail + 1) return address;
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
}

export type ZecAddressKind = 'unified' | 'sapling' | 'transparent' | null;

export function zecAddressKind(addr: string): ZecAddressKind {
  if (addr.startsWith('u1') || addr.startsWith('utest')) return 'unified';
  if (/^(zs|ztestsapling)/i.test(addr)) return 'sapling';
  if (addr.startsWith('t1') || addr.startsWith('t3')) return 'transparent';
  return null;
}

const BASE58 = /^[123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz]+$/;

/**
 * Why ZEC cannot be paid out to this address, or null when it can.
 * Shared by the swap form and the quote route so both refuse the same addresses.
 */
export function zecPayoutError(addr: string): string | null {
  switch (zecAddressKind(addr)) {
    case 'sapling':
      return 'Sapling (zs) addresses can no longer receive ZEC. Use a u1 or t1 address.';
    case 'unified':
      return addr.length < 80 ? 'Unified address too short' : null;
    case 'transparent':
      if (!BASE58.test(addr)) return 'Contains invalid characters';
      return addr.length === 35 ? null : `Transparent address must be 35 characters (currently ${addr.length})`;
    default:
      return 'Must start with u1, t1, or t3';
  }
}
