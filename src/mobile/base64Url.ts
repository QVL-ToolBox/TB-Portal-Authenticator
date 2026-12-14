const BASE64URL_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const BYTES_PER_GROUP = 3;
const BITS_PER_CHARACTER = 6;
const CHARACTER_MASK = 0b111111;

function groupOf(bytes: Uint8Array, start: number): number {
  return (bytes[start] << 16) | (bytes[start + 1] << 8) | bytes[start + 2];
}

export function base64UrlEncode(bytes: Uint8Array): string {
  let encoded = "";
  for (let start = 0; start < bytes.length; start += BYTES_PER_GROUP) {
    const group = groupOf(bytes, start);
    const characterCount = Math.min(bytes.length - start, BYTES_PER_GROUP) + 1;
    for (let position = 0; position < characterCount; position += 1) {
      const shift = (BYTES_PER_GROUP - position) * BITS_PER_CHARACTER;
      encoded += BASE64URL_ALPHABET[(group >> shift) & CHARACTER_MASK];
    }
  }
  return encoded;
}
