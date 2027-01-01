import { Button, ListItem, Skeleton } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import type { ReportState } from "./report-state";

export interface ReportRowProps extends ReportState {
  /** What its numbers show; null until they are read. */
  readonly finding: string | null;
}

/** One that can't be read: the rest stand as they are. */
function UnreadRow({ title, onRetry, testID }: ReportRowProps) {
  return (
    <ListItem
      tone="plain"
      title={title}
      titleLines={2}
      subtitle="This didn’t load"
      trailing={
        <Button
          variant="link"
          size="sm"
          onPress={onRetry}
          accessibilityLabel={`Try again: ${title}`}
        >
          Try again
        </Button>
      }
      testID={testID}
    />
  );
}

/**
 * One of the other reports (AReports): what its numbers show over its own name, and the way to all of it. One that
 * can't be read offers to try again, and the rest stand as they are.
 *
 *   <ReportRow title="What families pay" finding="Families have paid 46% of what they approved" href={href} … />
 */
export function ReportRow(props: ReportRowProps) {
  const { title, none, href, finding, error, isLoading, isEmpty, testID } = props;
  const link = usePageLink();
  if (error) return <UnreadRow {...props} />;
  if (isLoading || finding === null) {
    return <Skeleton className="my-2 h-13 w-full rounded-md" testID={`${testID}-loading`} />;
  }
  const said = isEmpty ? none : finding;
  return (
    <ListItem
      tone="plain"
      title={said}
      titleLines={3}
      subtitle={title}
      showChevron
      {...link(href)}
      accessibilityLabel={`${said}. Open the report: ${title}`}
      testID={testID}
    />
  );
}
