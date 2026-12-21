import { useAuditExport } from "@ampm/api-client";
import type { AuditExportQuery } from "@ampm/core";
import { useToast, type ToastOptions } from "@ampm/ui";

import { auditCsv } from "./audit-log.csv";
import { downloadCsv } from "./download-csv";

/** What the toast says: how much was downloaded, or that a phone can't keep the file. */
function exportToast(saved: boolean, rowCount: number, truncated: boolean): ToastOptions {
  if (!saved) return { title: "Download this from the website version", tone: "info" };
  if (truncated) return { title: `Downloaded the first ${rowCount} rows`, tone: "success" };
  return { title: `Downloaded ${rowCount} ${rowCount === 1 ? "row" : "rows"}`, tone: "success" };
}

/**
 * Downloads the history as the page has it narrowed, and says how it went. The server records the
 * download itself.
 *
 *   const csv = useAuditCsvExport(filters);
 *   <Button loading={csv.pending} onPress={csv.run}>Download</Button>
 */
export function useAuditCsvExport(filters: AuditExportQuery) {
  const toast = useToast();
  const auditExport = useAuditExport();
  const run = (): void => {
    if (auditExport.isPending) return;
    auditExport.mutate(filters, {
      onSuccess: (snapshot) => {
        const saved = downloadCsv("audit-log.csv", auditCsv(snapshot.rows));
        toast.show(exportToast(saved, snapshot.rowCount, snapshot.truncated));
      },
      onError: () => toast.show({ title: "We couldn’t download the history", tone: "danger" }),
    });
  };
  return { pending: auditExport.isPending, run };
}
