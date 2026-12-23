/** See `download-file.ts`: a browser saves files. */
export const CAN_SAVE_FILES: boolean = true;

/**
 * Trigger a browser download of text or bytes (staff workspace = the Expo web export): a Blob and a transient
 * object URL on a hidden anchor; the URL is revoked after the click. Returns true.
 *
 *   downloadFile("export.json", text, "application/json;charset=utf-8");
 */
export function downloadFile(
  filename: string,
  content: string | Uint8Array<ArrayBuffer>,
  type: string,
): boolean {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  // Defer the revoke so WebKit/Firefox can start the download before the URL is invalidated.
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return true;
}
