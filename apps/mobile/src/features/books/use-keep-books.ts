import { useBooksFile } from "@ampm/api-client";
import { isAppError, type BooksQuery } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { downloadBase64 } from "@/features/admin/download-base64";

/** Why a file did not come: in the server's words when there is too much for one, else that it failed. */
const refusalOf = (error: Error): string =>
  isAppError(error) && error.code === "validation_failed"
    ? error.message
    : "We couldn’t make the file. Try again.";

/**
 * Save AMPM's books of some days as an Excel file (D-343). The website version alone can, so nothing else offers it:
 * the server notes each file it makes as taken.
 *
 *   const { keep, isKeeping } = useKeepBooks();
 *   keep(days);
 */
export function useKeepBooks() {
  const toast = useToast();
  const file = useBooksFile();
  const keep = (days: BooksQuery): void => {
    if (file.isPending) return;
    file.mutate(days, {
      onSuccess: ({ fileName, workbook, rowCount }) => {
        downloadBase64(fileName, workbook, "excel");
        const rows = `${rowCount} ${rowCount === 1 ? "row" : "rows"}`;
        toast.show({ title: `Downloaded ${rows}`, tone: "success" });
      },
      onError: (error) => toast.show({ title: refusalOf(error), tone: "danger" }),
    });
  };
  return { keep, isKeeping: file.isPending };
}
