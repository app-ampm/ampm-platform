import { use } from "react";

import { cn, Icon, Row, StatusChip, Text, type StatusTone } from "@ampm/ui";

import { TeamLookContext } from "@/navigation/team-look";

export interface StatusMarkProps {
  readonly label: string;
  readonly tone: StatusTone;
}

/** The icon beside the words: a tick for what is settled, a warning for what needs somebody. */
const ICON = { success: "check", danger: "alert-triangle" } as const;

/**
 * Where something stands, in a team list's table: plain words in the team's new look, red with a warning only where
 * somebody has to act, so that a column of them stays quiet; a chip before it.
 *
 *   <StatusMark label="Not signed" tone="danger" />
 */
export function StatusMark({ label, tone }: StatusMarkProps) {
  const isPlain = use(TeamLookContext) !== null;
  if (!isPlain) return <StatusChip label={label} tone={tone} size="sm" />;
  const icon = tone === "success" || tone === "danger" ? ICON[tone] : null;
  const isAlert = tone === "danger";
  return (
    <Row gap={1.5}>
      {icon ? <Icon name={icon} size="xs" tone={isAlert ? "alert" : "highlight"} /> : null}
      <Text weight={isAlert ? "bold" : "medium"} className={cn("shrink", isAlert && "text-alert")}>
        {label}
      </Text>
    </Row>
  );
}
