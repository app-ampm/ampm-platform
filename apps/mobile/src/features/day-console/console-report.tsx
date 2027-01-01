import { useIncidents } from "@ampm/api-client";

import { ReportSheet } from "@/features/incidents/report-sheet";
import { DayButton } from "@/features/wedding-day/day-button";

export interface ConsoleReportProps {
  readonly projectId: string;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/**
 * The sheet that reports an incident from the console (AC-14.1). It stands over the page, not in its button, which is at
 * the page's top at a desk and under what is open on a phone: so turning a phone on its side keeps what is typed.
 *
 *   <ConsoleReport projectId={wedding.id} isOpen={isReporting} onClose={close} />
 */
export function ConsoleReport({ projectId, isOpen, onClose }: ConsoleReportProps) {
  const { data } = useIncidents(projectId);
  if (!data) return null;
  return <ReportSheet projectId={projectId} all={data} isOpen={isOpen} onClose={onClose} />;
}

export interface ConsoleReportButtonProps {
  readonly projectId: string;
  /** On a phone it is the page’s one gold button, as wide as the page. */
  readonly isMain?: boolean | undefined;
  readonly onPress: () => void;
}

/** Asks for that sheet; nothing until the wedding's people are known, whom an incident can be given to. */
export function ConsoleReportButton({
  projectId,
  isMain = false,
  onPress,
}: ConsoleReportButtonProps) {
  const { data } = useIncidents(projectId);
  if (!data) return null;
  return (
    <DayButton
      variant={isMain ? "primary" : "secondary"}
      fullWidth={isMain}
      onPress={onPress}
      testID="live-report"
    >
      Report an incident
    </DayButton>
  );
}
