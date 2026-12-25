import { useState } from "react";

import { useMe, useWeddingFunctions } from "@ampm/api-client";
import { dayOfWeek, type WeddingFunction, type WeddingProjectStaffView } from "@ampm/core";
import { Button, EmptyState, Grid, Icon, Row, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { FunctionCard } from "./function-card";
import { FunctionSheet } from "./function-sheet";
import { functionsByDay, functionsCount, outsideWords } from "./functions.format";
import { useFunctionPermissions } from "./use-function-permissions";

export interface WeddingFunctionsProps {
  readonly wedding: WeddingProjectStaffView;
}

interface FunctionsListProps {
  readonly wedding: WeddingProjectStaffView;
  readonly functions: readonly WeddingFunction[];
  /** Opens the form for one more; left out for a reader who may not add one. */
  readonly onAdd: (() => void) | undefined;
}

function FunctionsLoading() {
  return (
    <Stack gap={4.5} testID="functions-loading">
      <Skeleton className="h-12 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
    </Stack>
  );
}

/** The day, and that it isn't one of the wedding's where it isn't. */
function DayHeading({
  day,
  wedding,
}: Pick<FunctionsListProps, "wedding"> & { readonly day: string }) {
  const outside = outsideWords(day, wedding);
  return (
    <Stack gap={1}>
      <Text variant="heading" accessibilityRole="header">
        {dayOfWeek(day)}
      </Text>
      {outside ? (
        <Row gap={2}>
          <Icon name="alert-triangle" size="sm" tone="alert" />
          <Text className="shrink">{outside}</Text>
        </Row>
      ) : null}
    </Stack>
  );
}

/** The functions under their days; those of one day stand side by side where the window has the room. */
function FunctionsList({ wedding, functions, onAdd }: FunctionsListProps) {
  return (
    <Stack gap={6} testID="wedding-functions">
      <Row gap={3} justify="between" wrap>
        <Text tone="muted" className="shrink">
          {functionsCount(functions)}
        </Text>
        {onAdd ? (
          <Button variant="secondary" size="sm" icon="plus" onPress={onAdd} testID="function-add">
            Add a function
          </Button>
        ) : null}
      </Row>
      {functionsByDay(functions).map(({ day, functions: onDay }) => (
        <Stack key={day} gap={3} testID={`function-day-${day}`}>
          <DayHeading day={day} wedding={wedding} />
          <Grid columns={{ base: 1, md: 2, lg: 3 }} gap={3.5}>
            {onDay.map((fn) => (
              <FunctionCard key={fn.id} projectId={wedding.id} fn={fn} />
            ))}
          </Grid>
        </Stack>
      ))}
    </Stack>
  );
}

/** What stands on the tab: the list, what to do while it is empty, or that it did not load. */
function FunctionsBody({
  wedding,
  onAdd,
}: WeddingFunctionsProps & Pick<FunctionsListProps, "onAdd">) {
  const functions = useWeddingFunctions(wedding.id);
  if (functions.isError) {
    return (
      <SectionError
        title="Functions"
        error={functions.error}
        onRetry={() => void functions.refetch()}
      />
    );
  }
  if (functions.isPending) return <FunctionsLoading />;
  const { items } = functions.data;
  if (items.length > 0) {
    return <FunctionsList wedding={wedding} functions={items} onAdd={onAdd} />;
  }
  return (
    <EmptyState
      title="No functions yet"
      description={
        onAdd
          ? "Add the Mehendi, the Sangeet and the rest, each with its day. Times and venues can wait."
          : "The days of this wedding will be here once they are planned."
      }
      action={onAdd ? { label: "Add a function", onPress: onAdd, variant: "primary" } : undefined}
      testID="functions-none"
    />
  );
}

/**
 * The functions of a wedding by day (TW-34, D-314): each on a card of its own colour that opens its page,
 * and the form that adds one more.
 *
 *   <WeddingFunctions wedding={wedding} />
 */
export function WeddingFunctions({ wedding }: WeddingFunctionsProps) {
  const { canOpen, canAdd } = useFunctionPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  const [isAdding, setIsAdding] = useState(false);
  if (!isKnown) return <FunctionsLoading />;
  if (!canOpen) return <EmptyState icon="lock" title="Functions aren’t part of your role" />;
  return (
    <>
      <FunctionsBody wedding={wedding} onAdd={canAdd ? () => setIsAdding(true) : undefined} />
      {canAdd ? (
        <FunctionSheet
          wedding={wedding}
          fn={null}
          open={isAdding}
          onClose={() => setIsAdding(false)}
        />
      ) : null}
    </>
  );
}
