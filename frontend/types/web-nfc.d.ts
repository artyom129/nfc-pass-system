// Minimal Web NFC typings (not yet in TypeScript's DOM lib).
// Spec: https://w3c.github.io/web-nfc/ — supported in Chrome for Android only.

interface NDEFReadingEvent extends Event {
  readonly serialNumber: string;
}

interface NDEFScanOptions {
  signal?: AbortSignal;
}

declare class NDEFReader extends EventTarget {
  constructor();
  scan(options?: NDEFScanOptions): Promise<void>;
  onreading: ((this: NDEFReader, event: NDEFReadingEvent) => void) | null;
  onreadingerror: ((this: NDEFReader, event: Event) => void) | null;
}

interface Window {
  NDEFReader?: typeof NDEFReader;
}
