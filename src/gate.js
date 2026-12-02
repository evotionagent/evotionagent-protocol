import { REGISTER } from './registry.js';

// A well-formed EVM address: 0x + 40 hex. We validate shape, we never reject 0x-prefixed hex wholesale.
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
export const isAddress = (v) => typeof v === 'string' && ADDRESS.test(v);

// stated | absent | unconfirmed. A "stated" record carrying a malformed value is downgraded.
export function gateContract(rec = REGISTER.contract) {
  if (rec.state === 'stated') return isAddress(rec.value) ? 'stated' : 'unconfirmed';
  return rec.state === 'unconfirmed' ? 'unconfirmed' : 'absent';
}

export function gateUrl(rec) {
  if (rec.state !== 'stated' || typeof rec.url !== 'string') return 'absent';
  try {
    const u = new URL(rec.url);
    return u.protocol === 'https:' ? 'stated' : 'unconfirmed';
  } catch {
    return 'unconfirmed';
  }
}

// href exists only for stated records.
export const hrefFor = (rec) => (gateUrl(rec) === 'stated' ? rec.url : null);

// Handle is derived from the stored URL, never stored on its own.
export function handleFrom(rec) {
  const href = hrefFor(rec);
  if (!href) return null;
  const seg = new URL(href).pathname.split('/').filter(Boolean)[0];
  return seg ? `@${seg}` : null;
}
