import { useSubscriptionReportExport } from "@ampm/api-client";
import type { SubscriptionStatus } from "@ampm/core";
import { useToast, type ToastOptions } from "@ampm/ui";

import { downloadCsv } from "../admin/download-csv";
import { subscriptionReportCsv } from "./finance.csv";
import type { FinanceTab } from "./finance.format";

/** The file a view downloads as: "subscriptions-awaiting-payment.csv". */
const FILE_NAME: Record<FinanceTab, string> = {
  awaiting: "subscriptions-awaiting-payment.csv",
  active: "subscriptions-active.csv",
  expiring: "subscriptions-expiring.csv",
  all: "subscriptions.csv",
};

/** The toast after a download: saved (saying when it was cut short), or where to do it on a phone. */
function exportToast(saved: boolean, rowCount: number, truncated: boolean): ToastOptions {
  if (!saved) return { title: "Download this from the website version", tone: "info" };
  const noun = rowCount === 1 ? "row" : "rows";
  const title = truncated
    ? `Downloaded the first ${rowCount} ${noun}`
    : `Downloaded ${rowCount} ${noun}`;
  return { title, tone: "success" };
}

/**
 * Download the view's plans as a CSV (§5.16: Super Admin and Finance; the server audits it). The website
 * version saves the file; a phone says to do it there.
 *
 *   const report = useReportExport();
 *   report.run("awaiting", "pending_payment");
 */
export function useReportExport() {
  const toast = useToast();
  const reportExport = useSubscriptionReportExport();
  const run = (tab: FinanceTab, status: SubscriptionStatus | undefined): void => {
    if (reportExport.isPending) return;
    reportExport.mutate(
      { status },
      {
        onSuccess: (snapshot) => {
          const saved = downloadCsv(FILE_NAME[tab], subscriptionReportCsv(snapshot.rows));
          toast.show(exportToast(saved, snapshot.rowCount, snapshot.truncated));
        },
        onError: () => toast.show({ title: "We couldn’t download the payments", tone: "danger" }),
      },
    );
  };
  return { run, exporting: reportExport.isPending };
}
