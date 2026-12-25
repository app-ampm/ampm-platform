import type { InvitationListItem } from "@ampm/core";
import {
  DateInput,
  Grid,
  SegmentedControl,
  Select,
  Stack,
  Text,
  TimeInput,
  Toggle,
} from "@ampm/ui";

import { LANGUAGE_WORDS, optionsOf, SIDE_OPTIONS } from "@/features/guests/guests.format";

import { CHANNEL_WORDS, homesWords, OTHERS_READ } from "./guest-messages.format";
import { ALL, waysOf } from "./next-batch";
import type { NextBatchForm } from "./use-next-batch";

interface FieldsProps {
  readonly form: NextBatchForm;
  readonly invitation: InvitationListItem;
}

const WHO = [{ value: ALL, label: "Everybody" }, ...SIDE_OPTIONS] as const;
const LANGUAGES = [
  { value: ALL, label: "English and Hindi" },
  ...optionsOf(LANGUAGE_WORDS),
] as const;
const WHEN = [
  { value: "now", label: "Now" },
  { value: "later", label: "At a time" },
] as const;

/** Who, how, in which language and when: the four of the board. */
function FourChoices({ form, invitation }: FieldsProps) {
  const { draft, patch } = form;
  const ways = waysOf(invitation).map((value) => ({ value, label: CHANNEL_WORDS[value] }));
  return (
    <Grid columns={{ base: 1, md: 2, xl: 4 }} gap={4}>
      <Select
        label="Who"
        value={draft.side}
        options={WHO}
        onChange={(side) => patch({ side })}
        testID="batch-side"
      />
      <Select
        label="How"
        value={draft.channel}
        options={ways}
        onChange={(channel) => patch({ channel })}
        testID="batch-channel"
      />
      <Select
        label="Language"
        value={draft.language}
        options={LANGUAGES}
        onChange={(language) => patch({ language })}
        testID="batch-language"
      />
      <Select
        label="When"
        value={draft.isLater ? "later" : "now"}
        options={WHEN}
        onChange={(when) => patch({ isLater: when === "later" })}
        testID="batch-when"
      />
    </Grid>
  );
}

/** The day and the time, once it is not now. */
function LaterFields({ form }: Pick<FieldsProps, "form">) {
  const { draft, patch, faults } = form;
  if (!draft.isLater) return null;
  // What is not typed yet is not wrong yet.
  const said = (value: string, fault: string | undefined) => (value === "" ? undefined : fault);
  return (
    // The same columns as the four above, so that these stand under the first two.
    <Grid columns={{ base: 1, md: 2, xl: 4 }} gap={4}>
      <DateInput
        label="Day"
        value={draft.day}
        onChange={(day) => patch({ day })}
        errorText={said(draft.day, faults.day)}
        testID="batch-day"
      />
      <TimeInput
        label="Time"
        value={draft.time}
        onChange={(time) => patch({ time })}
        errorText={said(draft.time, faults.time)}
        helpText="Between 09:00 and 21:00, on India’s clock."
        testID="batch-time"
      />
    </Grid>
  );
}

/** Whose words the households of both sides read, where each side has its own. */
function OthersRead({ form }: Pick<FieldsProps, "form">) {
  const { draft, patch, check } = form;
  const count = check?.needSide ?? 0;
  if (count === 0) return null;
  return (
    <Stack gap={2} testID="batch-others">
      <Text variant="label">
        {`${homesWords(count)} ${count === 1 ? "is" : "are"} of both sides, or of neither. Whose words do they read?`}
      </Text>
      <SegmentedControl
        accessibilityLabel="Whose words they read"
        options={OTHERS_READ}
        value={draft.othersRead ?? ""}
        onChange={(value) => patch({ othersRead: value === "groom" ? "groom" : "bride" })}
        testID="batch-others-read"
      />
    </Stack>
  );
}

/**
 * What somebody chooses for the next batch (Admin-Invitations): who, how, in which language and when, and who is left out.
 *
 *   <NextBatchFields form={form} invitation={invitation} />
 */
export function NextBatchFields({ form, invitation }: FieldsProps) {
  const { draft, patch, check } = form;
  const asksAgain = draft.again || (check?.haveItAlready ?? 0) > 0;
  return (
    <Stack gap={4}>
      <FourChoices form={form} invitation={invitation} />
      <LaterFields form={form} />
      {invitation.type === "save_the_date" ? null : (
        <Toggle
          label="Only those who haven’t answered yet"
          value={draft.unansweredOnly}
          onValueChange={(unansweredOnly) => patch({ unansweredOnly })}
          testID="batch-unanswered"
        />
      )}
      {asksAgain ? (
        <Toggle
          label="Also those who have it already"
          description="They get the same message again."
          value={draft.again}
          onValueChange={(again) => patch({ again })}
          testID="batch-again"
        />
      ) : null}
      <OthersRead form={form} />
    </Stack>
  );
}
