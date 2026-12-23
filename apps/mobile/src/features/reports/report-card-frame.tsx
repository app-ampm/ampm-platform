import type { ReactNode } from "react";

import { SectionError, Skeleton, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

export interface ReportCardFrameProps {
  /** The report's own name, over the card while there is no finding to put there. */
  readonly title: string;
  /** What stands there with nothing in it, without its full stop. */
  readonly none: string;
  /** What went wrong, when it could not be read. */
  readonly error: Error | null;
  readonly onRetry: () => void;
  readonly isLoading: boolean;
  readonly isEmpty: boolean;
  /** The button that opens the whole report. */
  readonly open: ReactNode;
  readonly children: ReactNode;
  readonly testID: string;
}

/**
 * One report on the page of all of them: while it loads, when it can't be read, or with nothing in it, the others
 * stand as they are.
 *
 *   <ReportCardFrame title="Where leads come from" isLoading={!view} isEmpty={view?.total === 0} …>…</ReportCardFrame>
 */
export function ReportCardFrame(props: ReportCardFrameProps) {
  const { title, none, error, onRetry, isLoading, isEmpty, open, children, testID } = props;
  if (error) {
    return (
      <Panel title={title} className="grow" testID={testID}>
        <SectionError title={title} error={error} onRetry={onRetry} />
      </Panel>
    );
  }
  if (isLoading) {
    return <Skeleton className="h-72 w-full rounded-3xl" testID={`${testID}-loading`} />;
  }
  if (isEmpty) {
    return (
      <Panel title={title} trailing={open} className="grow" testID={testID}>
        <Text tone="muted">{`${none}.`}</Text>
      </Panel>
    );
  }
  return children;
}
