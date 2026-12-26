import { Select, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { FunctionPicks } from "./function-picks";
import { isMatched } from "./guest-import-form";
import { peopleWords, SIDE_OPTIONS } from "./guests.format";
import { NONE } from "./household-form";
import type { OpenImportForm } from "./use-guest-import-form";

interface PartProps {
  readonly form: OpenImportForm;
}

const unlessSaid = (isSaid: boolean): string | undefined =>
  isSaid ? "For those the file doesn’t say it of." : undefined;

const BLANK_OPTIONS = [
  { value: "above", label: "With the household above them" },
  { value: "own", label: "On their own" },
] as const;

/** Asked only of a file with a household here and there: its first person's row alone may name it. */
function BlankHouseholds({ form }: PartProps) {
  const { draft, setDraft, errors, fieldRef, check } = form;
  const count = check.data?.blankHouseholds ?? 0;
  if (count === 0) return null;
  return (
    <Select
      label="Where no household is written"
      value={draft.blankHousehold}
      options={BLANK_OPTIONS}
      onChange={(blankHousehold) => setDraft({ ...draft, blankHousehold })}
      placeholder="Choose where they belong"
      helpText={`${peopleWords(count)} in this file`}
      errorText={errors.blanks}
      required
      ref={fieldRef("blanks")}
      testID="guest-import-blanks"
    />
  );
}

function SideAndGroup({ form }: PartProps) {
  const { draft, setDraft, errors, fieldRef, opened } = form;
  const tiers = opened.file.tiers.map((name) => ({ value: name, label: name }));
  return (
    <>
      <Select
        label="Whose guests they are"
        value={draft.side}
        options={SIDE_OPTIONS}
        onChange={(side) => setDraft({ ...draft, side })}
        placeholder="Choose a side"
        helpText={unlessSaid(isMatched(draft, "side"))}
        errorText={errors.side}
        required
        ref={fieldRef("side")}
        testID="guest-import-side"
      />
      <Select
        label="Group"
        value={draft.tier}
        options={[{ value: NONE, label: "No group" }, ...tiers]}
        onChange={(tier) => setDraft({ ...draft, tier })}
        helpText={unlessSaid(isMatched(draft, "tier"))}
        testID="guest-import-tier"
      />
    </>
  );
}

function AskThemAll({ form }: PartProps) {
  const { draft, setDraft, opened } = form;
  const { functions } = opened.file;
  if (functions.length === 0) return null;
  return (
    <Stack gap={2}>
      <Text variant="label" className="text-md">
        Ask them all to
      </Text>
      <FunctionPicks
        functions={functions}
        picked={draft.functionIds}
        onChange={(functionIds) => setDraft({ ...draft, functionIds })}
        testID="guest-import-ask"
      />
    </Stack>
  );
}

/**
 * What is said of everybody in the file at once: whose guests they are, their group, what they are asked to, and what a
 * household left blank means. Where
 * a column says it of a guest, that stands.
 *
 *   <ImportEveryonePanel form={form} />
 */
export function ImportEveryonePanel({ form }: PartProps) {
  return (
    <Panel title="All of them" testID="guest-import-everyone">
      <Stack gap={4}>
        <BlankHouseholds form={form} />
        <SideAndGroup form={form} />
        <AskThemAll form={form} />
      </Stack>
    </Panel>
  );
}
