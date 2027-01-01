import type { ReactNode } from "react";

import { Button, Section, SectionError, Skeleton, Stack } from "@ampm/ui";

export interface ListSectionProps {
  readonly title: string;
  readonly query: {
    readonly isPending: boolean;
    readonly error: Error | null;
    readonly refetch: () => unknown;
  };
  /** The way to add one more; left out for one who may not, or while there is no room. */
  readonly add?: { readonly label: string; readonly onPress: () => void } | undefined;
  /** The rows: a `PeopleTable`, a `RowList`, or what is said while there is none. */
  readonly children: ReactNode;
  readonly testID: string;
}

/**
 * A part of a wedding's page that lists the people, the hotels or the venues of it: its rows once they are here, and
 * the way to add one beside its title (AWedPeople).
 *
 *   <ListSection title="Our team" query={team} add={{ label: "Add someone", onPress: open }} testID="wedding-team">
 *     {rows}
 *   </ListSection>
 */
export function ListSection({ title, query, add, children, testID }: ListSectionProps) {
  if (query.error) {
    return <SectionError title={title} error={query.error} onRetry={() => void query.refetch()} />;
  }
  const addButton = add ? (
    <Button variant="link" size="sm" onPress={add.onPress} testID={`${testID}-add`}>
      {add.label}
    </Button>
  ) : undefined;
  return (
    <Section title={title} trailing={addButton} testID={testID}>
      {query.isPending ? (
        <Stack gap={3}>
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </Stack>
      ) : (
        children
      )}
    </Section>
  );
}
