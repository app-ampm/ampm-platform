import { useState } from "react";

import { useIncidents } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { Button } from "@ampm/ui";

import { ReportSheet } from "./report-sheet";
import { useIncidentPermissions } from "./use-incident-permissions";

export interface ReportButtonProps {
  readonly wedding: WeddingProjectStaffView;
}

/**
 * Report an incident from another page of the wedding, without leaving it (Team-Live). Nothing for somebody who may not.
 *
 *   <ReportButton wedding={wedding} />
 */
export function ReportButton({ wedding }: ReportButtonProps) {
  const { canReport } = useIncidentPermissions(wedding);
  return canReport ? <OpenReportButton projectId={wedding.id} /> : null;
}

function OpenReportButton({ projectId }: { readonly projectId: string }) {
  const [isOpen, setOpen] = useState(false);
  const { data } = useIncidents(projectId);
  if (!data) return null;
  return (
    <>
      <Button
        variant="ink"
        fullWidth
        icon="alert-circle"
        onPress={() => setOpen(true)}
        testID="live-report"
      >
        Report an incident
      </Button>
      <ReportSheet
        projectId={projectId}
        all={data}
        isOpen={isOpen}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
