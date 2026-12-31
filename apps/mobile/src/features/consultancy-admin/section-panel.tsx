import { useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { Button, Section, SectionError, Skeleton, Stack } from "@ampm/ui";

export interface SectionPanelProps<T> {
  readonly title: string;
  readonly query: UseQueryResult<T>;
  /** What the button that adds a record says: "New site visit". */
  readonly createLabel: string;
  /** The form it opens, on a panel of its own under the records; `done` closes it. */
  readonly createForm: (done: () => void) => ReactNode;
  /** Whether the reader may add one; the button is left out otherwise. */
  readonly canCreate: boolean;
  readonly loadingTestID?: string | undefined;
  readonly children: (data: T) => ReactNode;
}

/**
 * A part of the request that keeps its own records (agreements, visits, milestones), on the page under its
 * title, with the button that adds one: the title stays put while they load, a failed load says so and
 * offers another try, and a part the reader may not see is left out.
 *
 *   <SectionPanel title="Site visits" query={visits} createLabel="New site visit" createForm={…} canCreate>
 *     {({ items }) => <VisitSteps visits={items} />}
 *   </SectionPanel>
 */
export function SectionPanel<T>(props: SectionPanelProps<T>) {
  const { title, query, createLabel, createForm, canCreate, loadingTestID, children } = props;
  const [isCreating, setIsCreating] = useState(false);
  if (query.isPending)
    return (
      <Section title={title} testID={loadingTestID}>
        <Skeleton className="h-24 w-full rounded-md" />
      </Section>
    );
  if (query.isError)
    return <SectionError title={title} error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <Section title={title}>
      <Stack gap={5}>
        {children(query.data)}
        {isCreating ? createForm(() => setIsCreating(false)) : null}
        {isCreating || !canCreate ? null : (
          <Button variant="secondary" size="sm" icon="plus" onPress={() => setIsCreating(true)}>
            {createLabel}
          </Button>
        )}
      </Stack>
    </Section>
  );
}
