import { Button, Input, SegmentedControl, Select, Sheet, Stack, Text } from "@ampm/ui";

import { nextVersionNumber } from "@/features/shown-versions/version.format";

import { useWordsForm, type WordsForm, type WordsTarget } from "./use-words-form";
import { inMode, type WordsMode } from "./words-form";

const TEXT_MAX = 5000;
const SUMMARY_MAX = 2000;

const MODES = [
  { value: "both", label: "The same for all" },
  { value: "sides", label: "One for each side" },
] as const satisfies readonly { readonly value: WordsMode; readonly label: string }[];

interface FieldsProps {
  readonly form: WordsForm;
}

interface TextProps extends FieldsProps {
  readonly side: "both" | "bride" | "groom";
  readonly label: string;
}

const TextField = ({ form: { draft, patch }, side, label }: TextProps) => (
  <Input
    label={label}
    multiline
    value={draft[side]}
    onChangeText={(text) => patch({ [side]: text })}
    placeholder="e.g. With the blessings of our elders, we invite you to…"
    maxLength={TEXT_MAX}
    testID={`invitation-words-${side}`}
  />
);

/** One text for everyone, or one for each side; what is written stays when the way changes. */
function WordsFields({ form }: FieldsProps) {
  const { draft, patch } = form;
  return (
    <>
      <SegmentedControl
        fullWidth
        accessibilityLabel="Whether both sides read the same"
        options={MODES}
        value={draft.mode}
        onChange={(value) => patch(inMode(draft, value === "sides" ? "sides" : "both"))}
        testID="invitation-words-mode"
      />
      {draft.mode === "both" ? (
        <TextField form={form} side="both" label="The words" />
      ) : (
        <>
          <TextField form={form} side="bride" label="For the bride’s side" />
          <TextField form={form} side="groom" label="For the groom’s side" />
        </>
      )}
      <Text tone="muted" className="text-md">
        This is what the guests read. Check every name with both families.
      </Text>
    </>
  );
}

/** What a version's own pictures begin as, for one that is started where there are some to take. */
function PicturesField({ form }: FieldsProps) {
  const { version, picturesFrom, draft, patch } = form;
  if (version || picturesFrom.length < 2) return null;
  return (
    <Select
      label="Its pictures"
      value={draft.picturesFrom}
      options={picturesFrom}
      onChange={(from) => patch({ picturesFrom: from })}
      helpText="You can add more and take any off."
      testID="invitation-pictures-from"
    />
  );
}

/**
 * The words of a version (TW-41): one text for everyone or one for each side, and a line for the family about what this
 * version is. For an invitation with no draft it starts the next version with them.
 *
 *   <WordsSheet {...{ projectId, invitation }} version={draft} isOpen={isOpen} onClose={close} onStarted={look} />
 */
export function WordsSheet(props: WordsTarget) {
  const { invitation, isOpen, onClose } = props;
  const form = useWordsForm(props);
  const { version, draft, patch } = form;
  const number = version?.versionNumber ?? nextVersionNumber(invitation);
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={version ? `Version ${number}` : `Add version ${number}`}
      footer={
        <Button
          size="lg"
          fullWidth
          loading={form.isPending}
          onPress={form.submit}
          testID="words-submit"
        >
          {version ? "Save" : `Start version ${number}`}
        </Button>
      }
      testID="words-sheet"
    >
      <Stack gap={4}>
        <WordsFields form={form} />
        <PicturesField form={form} />
        <Input
          label={number === 1 ? "A line about it" : "What changed"}
          multiline
          value={draft.summary}
          onChangeText={(summary) => patch({ summary })}
          placeholder="e.g. Gold foil on ivory, and the same picture for WhatsApp."
          maxLength={SUMMARY_MAX}
          helpText="The family reads this beside it. Their guests don’t."
          testID="invitation-summary"
        />
      </Stack>
    </Sheet>
  );
}
