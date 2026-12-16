/**
 * Download text as a file. This default (native, and the type-check target) cannot save a file (the
 * staff workspace is the web export), so it returns false and the caller guides the user to the web.
 * The web override (`download-file.web.ts`) triggers a real browser download.
 *
 *   downloadFile("export.json", text, "application/json"); // false on native
 */
export function downloadFile(_filename: string, _text: string, _type: string): boolean {
  return false;
}
