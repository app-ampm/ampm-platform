import { useState } from "react";
import { View } from "react-native";

import { PROPOSAL_COMMENT_MAX } from "@ampm/core";
import { Button, Checkbox, ConfirmSheet, Input, NumberedList, Text } from "@ampm/ui";

import { useKeptFlag, useKeptText } from "@/lib/kept-state";

import { CHANGES_BUTTON, type AnswerLook } from "./answer-look";

/** One of the usual things to change, to tick: "A lower price". */
export interface ChangeChoice {
  readonly key: string;
  readonly label: string;
  readonly detail?: string | undefined;
}

export interface AskForChangesProps {
  readonly recordId: string;
  /** What happens then, and who else sees it. */
  readonly description: string;
  /** An example of what could change. */
  readonly placeholder: string;
  /** The usual things to change, ticked before their own words; AMPM reads them as the first line. */
  readonly choices?: readonly ChangeChoice[] | undefined;
  /** What happens once it is sent, in order, in place of `description` in one sentence. */
  readonly next?: readonly string[] | undefined;
  readonly isSending: boolean;
  /** Sends what they wrote; `onDone` once AMPM has it. */
  readonly onSend: (changes: string, onDone: () => void) => void;
  readonly look?: AnswerLook | undefined;
  /** Begins the test ids: `proposal` for `proposal-changes`. */
  readonly testID: string;
}

/**
 * What they ticked and what they wrote, as the one message AMPM reads.
 *
 * @example
 * changesText(["A lower price"], "About ₹3,000 a plate?"); // "A lower price.\nAbout ₹3,000 a plate?"
 */
export function changesText(ticked: readonly string[], words: string): string {
  const line = ticked.length > 0 ? `${ticked.join(", ")}.` : "";
  return [line, words.trim()].filter(Boolean).join("\n");
}

/** What should change, kept while the page turns and when the answer does not reach AMPM. */
function useChanges({ recordId, onSend, choices = [] }: AskForChangesProps) {
  const [isAsking, setIsAsking] = useKeptFlag(`changes-${recordId}`);
  const [note, setNote] = useKeptText(`changes-${recordId}`);
  const [kept, setKept] = useKeptText(`changes-ticked-${recordId}`);
  const [isMissing, setIsMissing] = useState(false);
  const ticked = kept.split(",").filter(Boolean);
  const labels = choices.filter(({ key }) => ticked.includes(key)).map(({ label }) => label);
  const send = (): void => {
    const changes = changesText(labels, note);
    if (changes === "") return setIsMissing(true);
    onSend(changes, () => {
      setIsAsking(false);
      setNote("");
      setKept("");
    });
  };
  return {
    isAsking,
    open: () => setIsAsking(true),
    close: () => setIsAsking(false),
    note,
    write: (text: string) => {
      setNote(text);
      setIsMissing(false);
    },
    ticked,
    toggle: (key: string) => {
      setKept(
        (ticked.includes(key) ? ticked.filter((one) => one !== key) : [...ticked, key]).join(","),
      );
      setIsMissing(false);
    },
    /** What is left of AMPM's limit once the ticked line is in it. */
    room: PROPOSAL_COMMENT_MAX - changesText(labels, "").length - 1,
    isMissing,
    send,
  };
}

type Changes = ReturnType<typeof useChanges>;

/** The usual things to change, a ruled row each. */
function Choices({
  choices,
  changes,
  testID,
}: Required<Pick<AskForChangesProps, "choices" | "testID">> & { readonly changes: Changes }) {
  return (
    <View className="border-b border-subtle">
      {choices?.map(({ key, label, detail }) => (
        <Checkbox
          key={key}
          isChoice
          label={label}
          description={detail}
          checked={changes.ticked.includes(key)}
          onCheckedChange={() => changes.toggle(key)}
          className="border-t border-subtle py-1"
          testID={`${testID}-change-${key}`}
        />
      ))}
    </View>
  );
}

/** What happens once it is sent. */
function Next({ next }: { readonly next: readonly string[] }) {
  return (
    <View className="gap-2">
      <Text variant="subheading">What happens next</Text>
      <NumberedList look="plain" items={next.map((title) => ({ key: title, title }))} />
    </View>
  );
}

/**
 * "Ask for changes" on something AMPM shared: it asks what should change first (App-Changes), and the
 * client's words go to AMPM with the answer, as the first of its comments.
 *
 *   <AskForChanges recordId={proposal.id} description="We take it up with the hotel…" … testID="proposal" />
 */
export function AskForChanges(props: AskForChangesProps) {
  const { description, placeholder, choices, next, isSending, look = "row", testID } = props;
  const changes = useChanges(props);
  const { short = "Ask for changes", ...button } = CHANGES_BUTTON[look];
  return (
    <>
      <Button {...button} loading={isSending} onPress={changes.open} testID={`${testID}-changes`}>
        {short}
      </Button>
      <ConfirmSheet
        open={changes.isAsking}
        onClose={changes.close}
        title="What should change?"
        description={description}
        confirmLabel="Ask for changes"
        loading={isSending}
        onConfirm={changes.send}
        testID={`${testID}-changes-sheet`}
      >
        {choices ? <Choices choices={choices} changes={changes} testID={testID} /> : null}
        <Input
          label={choices ? "In your own words" : "What you’d like changed"}
          placeholder={placeholder}
          value={changes.note}
          onChangeText={changes.write}
          errorText={changes.isMissing ? "Tell us what you’d like changed." : undefined}
          multiline
          required={!choices}
          maxLength={changes.room}
          testID={`${testID}-changes-note`}
        />
        {next ? <Next next={next} /> : null}
      </ConfirmSheet>
    </>
  );
}
