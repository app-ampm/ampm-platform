import { Button, Text, useLayoutAt } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useBlockedSaveToast } from "@/features/hotels-admin/use-sheet-form";

import { hasQuestions } from "./guest-import-form";
import { addWords, nextCardWords } from "./guest-import.format";
import type { GuestImportForm } from "./use-guest-import-form";

/** The words of the one way on; null where a step has none. */
function nextWords({ step, opened, checked }: GuestImportForm): string | null {
  if (step === "file") return opened ? "Next, match columns" : null;
  if (step === "match") {
    return checked && !hasQuestions(checked) ? "Next, add them" : "Next, fix problems";
  }
  if (step === "fix") return "Next, add them";
  return checked?.guests === 0 ? null : addWords(checked?.guests ?? 0);
}

/** Whether the step that stands open leads on from here. */
export const hasNext = (form: GuestImportForm): boolean =>
  nextWords(form) !== null && form.result === null && !(form.check.isError && form.step !== "file");

interface PartProps {
  readonly form: GuestImportForm;
}

/** The way on: across the foot of a phone, at the right of the title on a tablet, in the ivory card at a desk. */
export function ImportNextButton({ form }: PartProps) {
  const isDesk = useLayoutAt("lg");
  const isPhone = !useLayoutAt("md");
  const sayBlocked = useBlockedSaveToast();
  const isAdd = form.step === "add";
  // Not while a cell is being read again: leaving its field by this very press must not swallow the press.
  const waitsForCheck = isAdd || form.step === "match";
  return (
    <Button
      size="lg"
      variant={isDesk ? "ink" : "primary"}
      loading={form.isAdding || (waitsForCheck && form.check.isFetching)}
      onPress={isAdd ? form.submit : () => form.next(sayBlocked)}
      className={isDesk || isPhone ? "w-full" : undefined}
      testID={isAdd ? "guest-import-add" : "guest-import-next"}
    >
      {nextWords(form) ?? undefined}
    </Button>
  );
}

/**
 * Beside each step at a desk, what comes next and the button that leads there (AGuestImport's "Four may be on the list
 * already"). Nothing where a step leads nowhere.
 *
 *   <ImportNextCard form={form} />
 */
export function ImportNextCard({ form }: PartProps) {
  const isDesk = useLayoutAt("lg");
  if (!isDesk || !hasNext(form)) return null;
  const { title, detail } = nextCardWords(form.step, form.opened?.file.people ?? 0, form.checked);
  return (
    <Panel tone="ivory" title={title} testID="guest-import-next-card">
      <Text tone="inherit">{detail}</Text>
      <ImportNextButton form={form} />
    </Panel>
  );
}
