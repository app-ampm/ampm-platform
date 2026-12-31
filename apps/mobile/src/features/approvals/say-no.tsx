import { useState } from "react";

import { PROPOSAL_COMMENT_MAX } from "@ampm/core";
import { Button, ConfirmSheet, Input } from "@ampm/ui";

import { useKeptFlag, useKeptText } from "@/lib/kept-state";

import { NO_BUTTON, type AnswerLook } from "./answer-look";

export interface SayNoProps {
  readonly recordId: string;
  /** "Say no to this proposal?" */
  readonly title: string;
  /** On the button: "Say no" unless it says otherwise. */
  readonly label?: string | undefined;
  /** Under the title: what else they could do, and that it is final. */
  readonly description?: string | undefined;
  /** An example of why not, where a no must say why; left out where it needn't. */
  readonly whyPlaceholder?: string | undefined;
  /** Whether a no can go without a word, though it is asked why. */
  readonly isWhyOptional?: boolean | undefined;
  readonly isSending: boolean;
  /** Sends the no, with why not where it was asked; `onDone` once AMPM has it. */
  readonly onSend: (onDone: () => void, why: string) => void;
  readonly look?: AnswerLook | undefined;
  readonly testID: string;
}

/** Why not, kept while the page turns and when the answer does not reach AMPM. */
function useNo({ recordId, whyPlaceholder, isWhyOptional = false, onSend }: SayNoProps) {
  const [isAsking, setIsAsking] = useKeptFlag(`decline-${recordId}`);
  const [why, setWhy] = useKeptText(`decline-${recordId}`);
  const [isMissing, setIsMissing] = useState(false);
  const send = (): void => {
    const reason = why.trim();
    const mustSayWhy = whyPlaceholder !== undefined && !isWhyOptional;
    if (mustSayWhy && reason === "") return setIsMissing(true);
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

interface WhyFieldProps extends Pick<SayNoProps, "whyPlaceholder" | "isWhyOptional" | "testID"> {
  readonly no: ReturnType<typeof useNo>;
}

/** Why not, on what can't be refused without a word. */
function WhyField({ no, whyPlaceholder, isWhyOptional = false, testID }: WhyFieldProps) {
  if (whyPlaceholder === undefined) return null;
  return (
    <Input
      label={isWhyOptional ? "Why not, if you’d like to say" : "Why not"}
      placeholder={whyPlaceholder}
      value={no.why}
      onChangeText={no.write}
      errorText={no.isMissing ? "Tell us why, in a few words." : undefined}
      multiline
      required={!isWhyOptional}
      maxLength={PROPOSAL_COMMENT_MAX}
      testID={`${testID}-decline-why`}
    />
  );
}

const INSTEAD =
  "If only some of it is wrong, ask for changes instead. You can’t change your answer here afterwards.";

/** Saying no settles it and cannot be undone in the app, so it takes a second press (D-250). */
export function SayNo(props: SayNoProps) {
  const { title, whyPlaceholder, isWhyOptional, isSending, testID } = props;
  const { label = "Say no", description = INSTEAD, look = "row" } = props;
  const no = useNo(props);
  const { short: _, ...button } = NO_BUTTON[look];
  return (
    <>
      <Button
        {...button}
        loading={isSending}
        onPress={() => no.setIsAsking(true)}
        testID={`${testID}-decline`}
      >
        {label}
      </Button>
      <ConfirmSheet
        open={no.isAsking}
        onClose={() => no.setIsAsking(false)}
        title={title}
        description={description}
        confirmLabel="Say no"
        destructive
        loading={isSending}
        onConfirm={no.send}
        testID={`${testID}-decline-sheet`}
      >
        <WhyField {...{ no, whyPlaceholder, isWhyOptional, testID }} />
      </ConfirmSheet>
    </>
  );
}
