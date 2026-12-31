import { useState } from "react";

import { useIncidents } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";

import { DayButton } from "@/features/wedding-day/day-button";

import { ReportSheet } from "./report-sheet";
import { useIncidentPermissions } from "./use-incident-permissions";

export interface ReportButtonProps {
  readonly wedding: WeddingProjectStaffView;
}

/**
 * Report an incident from another page of the wedding, without leaving it (ALive). Nothing for somebody who may not.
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
      <DayButton variant="secondary" fullWidth onPress={() => setOpen(true)} testID="live-report">
        Report an incident
      </DayButton>
      <ReportSheet
        projectId={projectId}
        all={data}
        isOpen={isOpen}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
