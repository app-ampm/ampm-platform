/**
 * Whether this version of the app can save a file at all: only the website version can. Asked before a file is fetched
 * from the server, which notes each one as taken (D-343).
 */
export const CAN_SAVE_FILES: boolean = false;

/**
 * Download text, or the bytes of a workbook, as a file. This default (native, and the type-check target) cannot save a
 * file (the staff workspace is the web export), so it returns false and the caller guides the user to the web.
 * The web override (`download-file.web.ts`) triggers a real browser download.
 *
 *   downloadFile("export.json", text, "application/json"); // false on native
 */
export function downloadFile(
  _filename: string,
  _content: string | Uint8Array<ArrayBuffer>,
  _type: string,
): boolean {
  return false;
}
