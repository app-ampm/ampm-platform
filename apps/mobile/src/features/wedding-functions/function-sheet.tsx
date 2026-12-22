import { Button, Sheet, Stack } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";

import {
  FunctionLookFields,
  FunctionNoteFields,
  WhatFields,
  WhenFields,
  WhereFields,
} from "./function-fields";
import { useFunctionForm, type FunctionFormTarget } from "./use-function-form";

/**
 * Add a function to a wedding, or change one (TW-34): only its kind, its name and its day must be given.
 * Where it stands is changed on its own page, not here.
 *
 *   <FunctionSheet wedding={wedding} fn={null} open={isAdding} onClose={close} />
 */
export function FunctionSheet({ wedding, fn, open, onClose }: FunctionFormTarget) {
  const form = useFunctionForm({ wedding, fn, open, onClose });
  const title = useLast(open ? (fn?.name ?? "Add a function") : null);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title ?? "Add a function"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="function-submit">
          {fn ? "Save" : "Add the function"}
        </Button>
      }
      testID="function-sheet"
    >
      <Stack gap={4}>
        <WhatFields form={form} fn={fn} />
        <WhenFields form={form} wedding={wedding} />
        <WhereFields form={form} fn={fn} />
        <FunctionLookFields draft={form.draft} patch={form.patch} />
        <FunctionNoteFields form={form} />
      </Stack>
    </Sheet>
  );
}
