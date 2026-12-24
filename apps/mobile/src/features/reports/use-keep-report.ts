import { useReportFile, type ReportFilters } from "@ampm/api-client";
import type { ReportFile } from "@ampm/core";
import type { WeddingReport } from "@ampm/policy";
import { useToast, type ToastOptions } from "@ampm/ui";

import { downloadCsv } from "@/features/admin/download-csv";
import { CAN_SAVE_FILES } from "@/features/admin/download-file";

const NOT_HERE: ToastOptions = { title: "Download this from the website version", tone: "info" };

/** What is said after a download: how much is in it, and that it was cut short. */
function keptToast({ rowCount, truncated }: ReportFile): ToastOptions {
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
    // Said before anything is asked for: the server notes each file it makes as taken.
    if (!CAN_SAVE_FILES) {
      toast.show(NOT_HERE);
      return;
    }
    file.mutate(
      { report, filters },
      {
        onSuccess: (kept) => {
          downloadCsv(kept.fileName, kept.csv);
          toast.show(keptToast(kept));
        },
        onError: () => toast.show({ title: "We couldn’t download the report", tone: "danger" }),
      },
    );
  };
  return { keep, isKeeping: file.isPending };
}
