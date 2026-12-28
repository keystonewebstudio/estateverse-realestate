import { webcrypto } from 'node:crypto'
// jsdom doesn't always expose SubtleCrypto; use Node's Web Crypto implementation (same API as browsers)
if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
