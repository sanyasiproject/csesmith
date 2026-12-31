import { MAX_OUTPUT_BYTES } from './constants';

// Keeps the first part of a very long output, so a loop that prints forever cannot fill the memory.
export class OutputCollector {
  private readonly chunks: Uint8Array[] = [];
  private size = 0;

  add(bytes: Uint8Array): void {
    if (this.size < MAX_OUTPUT_BYTES) this.chunks.push(bytes.slice());
    this.size += bytes.length;
  }

  text(): string {
    const decoder = new TextDecoder();
    const value = this.chunks.map((chunk) => decoder.decode(chunk, { stream: true })).join('');
    return this.size > MAX_OUTPUT_BYTES ? `${value}\n… output cut here because it is too long` : value;
  }
}
