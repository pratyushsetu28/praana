import * as ExpoCrypto from 'expo-crypto';

// Supabase expects the WebCrypto surface for S256 PKCE. Delegate to Expo's
// native implementations on Hermes; preserve a complete browser implementation.
const nativeCrypto = {
  getRandomValues: ExpoCrypto.getRandomValues,
  randomUUID: ExpoCrypto.randomUUID,
  subtle: {
    digest(algorithm: string | { name: string }, data: BufferSource): Promise<ArrayBuffer> {
      const name = typeof algorithm === 'string' ? algorithm : algorithm.name;
      if (name !== 'SHA-256') return Promise.reject(new Error(`Unsupported digest: ${name}`));
      return ExpoCrypto.digest(ExpoCrypto.CryptoDigestAlgorithm.SHA256, data);
    },
  },
};
const runtime = globalThis as unknown as { crypto?: typeof nativeCrypto };
if (!runtime.crypto) runtime.crypto = nativeCrypto;
else if (!runtime.crypto.subtle) runtime.crypto.subtle = nativeCrypto.subtle;
