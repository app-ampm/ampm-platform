/*
 * Photos are made smaller in the browser before they are sent (the hotel form's, plan §4.5; a guest's ID, D-393): the
 * longest side at most 2,560 px, turned the way the camera held it. Drawing through a canvas also leaves the camera's
 * metadata (location, device) behind; the API strips it again from what it keeps.
 */

/** The longest side a photo is sent at. */
export const PHOTO_LONG_SIDE_PX = 2560;

/** The type a downscaled photo is encoded as: its own where a canvas encodes it, else JPEG. */
const ENCODED_AS: Readonly<Record<string, string>> = {
  "image/png": "image/png",
  "image/webp": "image/webp",
};

/**
 * The size a photo is drawn at: scaled so its longest side is at most `longSide`, never enlarged.
 *
 * @example
 * downscaledSize(5000, 2500); // { width: 2560, height: 1280 }
 */
export function downscaledSize(
  width: number,
  height: number,
  longSide = PHOTO_LONG_SIDE_PX,
): { readonly width: number; readonly height: number } {
  const scale = Math.min(1, longSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** The canvas's picture as a file of `type`, or null where the browser cannot encode it. */
function encoded(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.9));
}

/**
 * A photo ready to send: drawn at most 2,560 px on its longest side, or the file itself when it is
 * already that small, when the browser cannot draw it (a HEIC photo, which the API then refuses in words
 * the person can act on), or when there is no canvas (a test).
 *
 *   const body = await downscaledPhoto(file);
 */
export async function downscaledPhoto(file: File): Promise<Blob> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  try {
    const size = downscaledSize(bitmap.width, bitmap.height);
    if (size.width === bitmap.width && size.height === bitmap.height) return file;
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, size.width, size.height);
    return (await encoded(canvas, ENCODED_AS[file.type] ?? "image/jpeg")) ?? file;
  } finally {
    bitmap.close();
  }
}
