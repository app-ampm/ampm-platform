import type { Href } from "expo-router";

import { DayButton } from "@/features/wedding-day/day-button";
import { usePageLink } from "@/navigation/use-page-link";

export interface MoreLinkProps {
  readonly label: string;
  readonly href: Href;
  readonly testID: string;
}

/**
 * The way to all of it at the right of a part's title, tall enough for a thumb.
 *
 *   <MoreLink label="Roster" href={weddingRosterHref(projectId)} testID="console-roster" />
 */
export function MoreLink({ label, href, testID }: MoreLinkProps) {
  const link = usePageLink();
  return (
    <DayButton variant="link" atDesk="sm" {...link(href)} className="min-w-touch" testID={testID}>
      {label}
    </DayButton>
  );
}
