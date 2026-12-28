/** Real SHA-256 via the browser's Web Crypto API (crypto.subtle). */
const toHex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')

export async function sha256Buffer(data: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data)
  return toHex(digest)
}

export async function sha256File(file: File | Blob): Promise<string> {
  return sha256Buffer(await file.arrayBuffer())
}

export async function sha256Text(text: string): Promise<string> {
  return sha256Buffer(new TextEncoder().encode(text).buffer as ArrayBuffer)
}

/**
 * SIMULATED ledger reference. This is NOT a blockchain transaction — no network is contacted.
 * It derives a deterministic, transaction-looking identifier from the hash purely for UI demonstration.
 */
export function simulatedTxFromHash(hash: string) {
  const tx = '0x' + (hash + hash).slice(7, 71)
  const block = 18_000_000 + (parseInt(hash.slice(0, 6) || '0', 16) % 900_000)
  return { tx, block }
}

export const shortHash = (h: string, n = 10) => (h ? `${h.slice(0, n)}…${h.slice(-6)}` : '—')

/* ---------------- Password hashing (demo-grade, client-side) ----------------
 * PBKDF2-HMAC-SHA-256, 100,000 iterations, 16-byte random salt, 256-bit output.
 * Plaintext passwords are never stored. Because this is a frontend-only demo, the hashes
 * still live in the browser's localStorage, so this is NOT production authentication.
 */
export const PBKDF2_ITERATIONS = 100_000

export function generateSalt(bytes = 16): string {
  const a = new Uint8Array(bytes)
  crypto.getRandomValues(a)
  return Array.from(a).map((b) => b.toString(16).padStart(2, '0')).join('')
}

const hexToBytes = (hex: string) => new Uint8Array((hex.match(/.{2}/g) ?? []).map((h) => parseInt(h, 16)))

export async function hashPassword(password: string, saltHex: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: hexToBytes(saltHex), iterations: PBKDF2_ITERATIONS }, key, 256)
  return toHex(bits)
}

/** Constant-time-style comparison of two hex digests. */
export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

export async function verifyPassword(password: string, saltHex: string, hashHex: string) {
  return safeEqual(await hashPassword(password, saltHex), hashHex)
}
