import '@testing-library/jest-dom';
import { randomUUID } from 'node:crypto';

// jsdom does not implement crypto.randomUUID, which the installation-id helper
// relies on in the browser.
if (typeof globalThis.crypto.randomUUID !== 'function') {
  Object.defineProperty(globalThis.crypto, 'randomUUID', { value: randomUUID });
}
