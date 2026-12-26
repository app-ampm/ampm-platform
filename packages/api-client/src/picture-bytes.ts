/** A picture somebody has just taken or picked: a file in a browser, a JPEG as text on a phone. */
export type TakenPicture = { readonly file: BodyInit } | { readonly base64: string };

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

/**
 * A picture as it is sent.
 *
 * @example
 * api.upload(path, { body: bodyOf(picture), contentType: "application/octet-stream", schema });
 */
export const bodyOf = (picture: TakenPicture): BodyInit =>
  "file" in picture ? picture.file : bytesOf(picture.base64);
