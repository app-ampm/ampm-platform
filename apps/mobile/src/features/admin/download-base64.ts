import { downloadFile } from "./download-file";

/** What the server sends as a file in base64, and what each is to a browser. */
const TYPES = {
  excel: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
} as const;

/**
 * Download a file as the server sends one, in base64. Like `downloadFile`, only the website version can.
 *
 *   downloadBase64(fileName, pdf, "pdf");
 */
export function downloadBase64(
  fileName: string,
  content: string,
  kind: keyof typeof TYPES,
): boolean {
  const bytes = Uint8Array.from(atob(content), (letter) => letter.charCodeAt(0));
  return downloadFile(fileName, bytes, TYPES[kind]);
}
