import type { LeadView } from "@ampm/core";
import { cn, Icon, Row, Text } from "@ampm/ui";

import { leadSignals } from "./lead-signals";

export interface LeadSignalLinesProps {
  readonly lead: LeadView;
  readonly now: number;
  readonly className?: string | undefined;
}

/** What is next for a lead, or late, each a line with its icon; what is late takes the alert colour. */
export function LeadSignalLines({ lead, now, className }: LeadSignalLinesProps) {
  return leadSignals(lead, now).map(({ key, icon, text, isAlert }) => (
    <Row key={key} gap={1.5} align="start" className={cn("pt-0.5", className)}>
      <Icon
        name={icon}
        size="sm"
        tone="inherit"
        className={isAlert ? "text-alert" : "text-primary"}
      />
      <Text weight="extrabold" className={cn("min-w-0 flex-1 text-sm", isAlert && "text-alert")}>
        {text}
      </Text>
    </Row>
  ));
}
