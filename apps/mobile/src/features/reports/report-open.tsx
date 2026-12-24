import type { Href } from "expo-router";

import { Button } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

export interface ReportOpenProps {
  /** The report's own name, since what a card is titled with changes with its numbers. */
  readonly title: string;
  readonly href: Href;
  readonly testID: string;
}

/**
 * The button that opens a report from its card.
 *
 *   <Panel title="…" trailing={<ReportOpen title="What families pay" href={href} testID="…" />}>…</Panel>
 */
export function ReportOpen({ title, href, testID }: ReportOpenProps) {
  const link = usePageLink();
  return (
    <Button
      variant="secondary"
      size="sm"
      {...link(href)}
      accessibilityLabel={`Open the report: ${title}`}
      testID={testID}
    >
      Open
    </Button>
  );
}
