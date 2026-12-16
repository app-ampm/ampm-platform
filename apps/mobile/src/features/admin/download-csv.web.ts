import { downloadFile } from "./download-file";

/** Trigger a browser download of CSV text (staff workspace = the Expo web export). Returns true. */
export function downloadCsv(filename: string, csv: string): boolean {
  return downloadFile(filename, csv, "text/csv;charset=utf-8");
}
