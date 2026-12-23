import { useState } from "react";

import { PROPOSAL_COMMENT_MAX } from "@ampm/core";
import { Button, ConfirmSheet, Input } from "@ampm/ui";

import { useKeptFlag, useKeptText } from "@/lib/kept-state";

export interface SayNoProps {
  readonly recordId: string;
  /** "Say no to this proposal?" */
  readonly title: string;
  /** An example of why not, where a no must say why; left out where it needn't. */
  readonly whyPlaceholder?: string | undefined;
  readonly isSending: boolean;
  /** Sends the no, with why not where it was asked; `onDone` once AMPM has it. */
  readonly onSend: (onDone: () => void, why: string) => void;
  readonly testID: string;
}

/** Why not, kept while the page turns and when the answer does not reach AMPM. */
function useNo({ recordId, whyPlaceholder, onSend }: SayNoProps) {
  const [isAsking, setIsAsking] = useKeptFlag(`decline-${recordId}`);
  const [why, setWhy] = useKeptText(`decline-${recordId}`);
  const [isMissing, setIsMissing] = useState(false);
  const send = (): void => {
    const reason = why.trim();
    if (whyPlaceholder !== undefined && reason === "") return setIsMissing(true);
    onSend(() => {
      setIsAsking(false);
      setWhy("");
    }, reason);
  };
  const write = (text: string): void => {
    setWhy(text);
    setIsMissing(false);
  };
  return { isAsking, setIsAsking, why, write, isMissing, send };
}

interface WhyFieldProps extends Pick<SayNoProps, "whyPlaceholder" | "testID"> {
  readonly no: ReturnType<typeof useNo>;
}

/** Why not, on what can't be refused without a word. */
function WhyField({ no, whyPlaceholder, testID }: WhyFieldProps) {
  if (whyPlaceholder === undefined) return null;
  return (
    <Input
      label="Why not"
      placeholder={whyPlaceholder}
      value={no.why}
      onChangeText={no.write}
      errorText={no.isMissing ? "Tell us why, in a few words." : undefined}
      multiline
      required
      maxLength={PROPOSAL_COMMENT_MAX}
      testID={`${testID}-decline-why`}
    />
  );
}

/** Saying no settles it and cannot be undone in the app, so it takes a second press (D-250). */
export function SayNo(props: SayNoProps) {
  const { title, whyPlaceholder, isSending, testID } = props;
  const no = useNo(props);
  return (
    <>
      <Button
        variant="secondary"
        loading={isSending}
        onPress={() => no.setIsAsking(true)}
        className="flex-auto"
        testID={`${testID}-decline`}
      >
        Say no
      </Button>
      <ConfirmSheet
        open={no.isAsking}
        onClose={() => no.setIsAsking(false)}
        title={title}
        description="If only some of it is wrong, ask for changes instead. You can’t change your answer here afterwards."
        confirmLabel="Say no"
        destructive
        loading={isSending}
        onConfirm={no.send}
        testID={`${testID}-decline-sheet`}
      >
        <WhyField no={no} whyPlaceholder={whyPlaceholder} testID={testID} />
      </ConfirmSheet>
    </>
  );
}
