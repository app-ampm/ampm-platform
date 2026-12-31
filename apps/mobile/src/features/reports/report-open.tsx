import type { Href } from "expo-router";

import { Button } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

export interface ReportOpenProps {
  /** The report's own name, since what its part is titled with changes with its numbers. */
  readonly title: string;
  readonly href: Href;
  readonly testID: string;
}

/**
 * The way to a whole report, at the right of its finding.
 *
 *   <Section title="…" trailing={<ReportOpen title="What families pay" href={href} testID="…" />}>…</Section>
 */
export function ReportOpen({ title, href, testID }: ReportOpenProps) {
  const link = usePageLink();
  return (
    <Button
      variant="link"
      size="sm"
      {...link(href)}
      accessibilityLabel={`Open the report: ${title}`}
      testID={testID}
    >
      Open the report
    </Button>
  );
}
