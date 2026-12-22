import { useState } from "react";

import { PROPOSAL_COMMENT_MAX } from "@ampm/core";
import { Button, ConfirmSheet, Input } from "@ampm/ui";

import { useKeptFlag, useKeptText } from "@/lib/kept-state";

export interface AskForChangesProps {
  readonly recordId: string;
  /** What happens then, and who else sees it. */
  readonly description: string;
  /** An example of what could change. */
  readonly placeholder: string;
  readonly isSending: boolean;
  /** Sends what they wrote; `onDone` once AMPM has it. */
  readonly onSend: (changes: string, onDone: () => void) => void;
  /** Begins the test ids: `proposal` for `proposal-changes`. */
  readonly testID: string;
}

/** What should change, kept while the page turns and when the answer does not reach AMPM. */
function useChanges({ recordId, onSend }: AskForChangesProps) {
  const [isAsking, setIsAsking] = useKeptFlag(`changes-${recordId}`);
  const [note, setNote] = useKeptText(`changes-${recordId}`);
  const [isMissing, setIsMissing] = useState(false);
  const send = (): void => {
    const changes = note.trim();
    if (changes === "") return setIsMissing(true);
    onSend(changes, () => {
      setIsAsking(false);
      setNote("");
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
    isMissing,
    send,
  };
}

/**
 * "Ask for changes" on something AMPM shared: it asks what should change first (App-Changes), and the
 * client's words go to AMPM with the answer, as the first of its comments.
 *
 *   <AskForChanges recordId={proposal.id} description="We take it up with the hotel…" … testID="proposal" />
 */
export function AskForChanges(props: AskForChangesProps) {
  const { description, placeholder, isSending, testID } = props;
  const changes = useChanges(props);
  return (
    <>
      <Button
        variant="secondary"
        fullWidth
        loading={isSending}
        onPress={changes.open}
        className="flex-1"
        testID={`${testID}-changes`}
      >
        Ask for changes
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
        <Input
          label="What you’d like changed"
          placeholder={placeholder}
          value={changes.note}
          onChangeText={changes.write}
          errorText={changes.isMissing ? "Tell us what you’d like changed." : undefined}
          multiline
          required
          maxLength={PROPOSAL_COMMENT_MAX}
          testID={`${testID}-changes-note`}
        />
      </ConfirmSheet>
    </>
  );
}
