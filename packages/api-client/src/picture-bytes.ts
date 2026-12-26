/**
 * The bytes of a picture that is kept as text.
 *
 * @example
 * bytesOf("/9j/4A=="); // Uint8Array [255, 216, 255, 224]
 */
export function bytesOf(base64: string): Uint8Array<ArrayBuffer> {
  const letters = atob(base64);
  const bytes = new Uint8Array(letters.length);
  for (let at = 0; at < letters.length; at += 1) bytes[at] = letters.charCodeAt(at);
  return bytes;
}
