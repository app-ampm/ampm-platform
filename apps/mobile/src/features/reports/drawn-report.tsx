import type { ReactNode } from "react";
import { View } from "react-native";

import { Section, SectionError, Skeleton, Text } from "@ampm/ui";

import type { ReportState } from "./report-state";

export interface DrawnReportProps extends Omit<ReportState, "href"> {
  /** The way to the whole report. */
  readonly open: ReactNode;
  readonly children: ReactNode;
}

/**
 * One report drawn on the page of all of them: while it loads, when it can't be read, or with nothing in it, the others
 * stand as they are.
 *
 *   <DrawnReport title="Where leads come from" isLoading={!view} isEmpty={view?.total === 0} …>…</DrawnReport>
 */
export function DrawnReport(props: DrawnReportProps) {
  const { title, none, error, onRetry, isLoading, isEmpty, open, children, testID } = props;
  if (error) {
    return (
      <View testID={testID}>
        <SectionError title={title} error={error} onRetry={onRetry} />
      </View>
    );
  }
  if (isLoading) {
    return <Skeleton className="h-64 w-full rounded-md" testID={`${testID}-loading`} />;
  }
  if (isEmpty) {
    return (
      <Section title={title} trailing={open} testID={testID}>
        <Text tone="muted">{`${none}.`}</Text>
      </Section>
    );
  }
  return children;
}
