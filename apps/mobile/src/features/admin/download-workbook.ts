import { downloadFile } from "./download-file";

const EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * Download an Excel file as the server sends one, in base64. Like `downloadFile`, only the website version can.
 *
 *   downloadWorkbook(fileName, workbook);
 */
export function downloadWorkbook(fileName: string, workbook: string): boolean {
  const bytes = Uint8Array.from(atob(workbook), (letter) => letter.charCodeAt(0));
  return downloadFile(fileName, bytes, EXCEL);
}
