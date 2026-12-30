import { webcrypto } from 'node:crypto'
// use node crypto, jsdom does not have it
if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
