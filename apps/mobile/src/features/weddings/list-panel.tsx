import type { ReactNode } from "react";
import { View } from "react-native";

import { Button, SectionError, Skeleton, Stack } from "@ampm/ui";

import { Panel } from "@/components/panel";

export interface ListPanelProps {
  readonly title: string;
  readonly query: {
    readonly isPending: boolean;
    readonly error: Error | null;
    readonly refetch: () => unknown;
  };
  /** The way to add one more; left out for one who may not, or while there is no room. */
  readonly add?: { readonly label: string; readonly onPress: () => void } | undefined;
  readonly children: ReactNode;
  readonly testID: string;
}

/**
 * A card listing the people, the hotels or the venues of a wedding: its rows once they are here, and the
 * button that adds one.
 *
 *   <ListPanel title="Our team" query={team} add={{ label: "Add someone", onPress: open }} testID="wedding-team">
 *     {rows}
 *   </ListPanel>
 */
export function ListPanel({ title, query, add, children, testID }: ListPanelProps) {
  if (query.error) {
    return <SectionError title={title} error={query.error} onRetry={() => void query.refetch()} />;
  }
  const addButton = add ? (
    <Button
      variant="secondary"
      size="sm"
      icon="plus"
      onPress={add.onPress}
      testID={`${testID}-add`}
    >
      {add.label}
    </Button>
  ) : undefined;
  return (
    <Panel title={title} trailing={addButton} testID={testID}>
      {query.isPending ? (
        <Stack gap={3}>
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </Stack>
      ) : (
        <View>{children}</View>
      )}
    </Panel>
  );
}
