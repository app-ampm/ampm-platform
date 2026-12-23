import { useReportFile, type ReportFilters } from "@ampm/api-client";
import type { ReportFile } from "@ampm/core";
import type { WeddingReport } from "@ampm/policy";
import { useToast, type ToastOptions } from "@ampm/ui";

import { downloadCsv } from "@/features/admin/download-csv";

/** What is said after a download: how much is in it, that it was cut short, or where to do it from a phone. */
export function keptToast(
  isSaved: boolean,
  { rowCount, truncated }: Pick<ReportFile, "rowCount" | "truncated">,
): ToastOptions {
  if (!isSaved) return { title: "Download this from the website version", tone: "info" };
  const rows = `${rowCount} ${rowCount === 1 ? "row" : "rows"}`;
  return {
    title: truncated ? `Downloaded the first ${rows}` : `Downloaded ${rows}`,
    tone: "success",
  };
}

/**
 * Keep a report as a file, narrowed as it is on the page (P-10: the server leaves out what the person may not take,
 * and notes who took it). The website version saves it; a phone says to do it there.
 *
 *   const { keep, isKeeping } = useKeepReport();
 *   keep("budgets", filters);
 */
export function useKeepReport() {
  const toast = useToast();
  const file = useReportFile();
  const keep = (report: WeddingReport, filters: ReportFilters): void => {
    if (file.isPending) return;
    file.mutate(
      { report, filters },
      {
        onSuccess: (kept) => toast.show(keptToast(downloadCsv(kept.fileName, kept.csv), kept)),
        onError: () => toast.show({ title: "We couldn’t download the report", tone: "danger" }),
      },
    );
  };
  return { keep, isKeeping: file.isPending };
}
