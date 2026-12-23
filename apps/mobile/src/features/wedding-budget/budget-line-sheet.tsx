import { Button, Callout, Sheet, Stack } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";

import { AmountFields, InternalFields, WhatFields } from "./budget-line-fields";
import { useBudgetLineForm, type BudgetLineTarget } from "./use-budget-line-form";

/**
 * Add a line to the budget, or change one (TW-36): only what it is for and its category must be given. While
 * the family decides on a line, what they were asked about can only be read here. What they approved is never
 * changed here at all.
 *
 *   <BudgetLineSheet wedding={wedding} line={null} open={isAdding} onClose={close} />
 */
export function BudgetLineSheet({ wedding, line, open, onClose }: BudgetLineTarget) {
  const form = useBudgetLineForm({ wedding, line, open, onClose });
  const title = useLast(open ? (line?.title ?? "Add a line") : null);
  const isWaiting = line?.status === "proposed";
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title ?? "Add a line"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="budget-submit">
          {line ? "Save" : "Add the line"}
        </Button>
      }
      testID="budget-line-sheet"
    >
      <Stack gap={4}>
        {isWaiting ? (
          <Callout kind="info" title="The family is deciding on this">
            Take the question back first to change what they were asked about.
          </Callout>
        ) : null}
        <WhatFields form={form} isLocked={isWaiting} />
        <AmountFields form={form} isLocked={isWaiting} />
        <InternalFields form={form} />
      </Stack>
    </Sheet>
  );
}
