import { useState } from "react";

import { useMoveRequest, useWriteToFamily } from "@ampm/api-client";
import type { StaffClientRequestDetail } from "@ampm/core";

import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { useKeptText } from "@/lib/kept-state";

import { wordsMissing, type AnswerAction, type AnswerKey } from "./answer-actions";

export interface RequestAnswerForm {
  readonly words: string;
  readonly setWords: (words: string) => void;
  /** What they pressed needs words, and there are none. */
  readonly errorText: string | undefined;
  /** What is on its way. */
  readonly sending: AnswerKey | null;
  readonly send: (action: AnswerAction) => void;
}

/**
 * What is being written to the family and what each button does with it: the words go with the move, or alone.
 * They stay until AMPM has them, and are kept while the page is laid out again.
 *
 *   const form = useRequestAnswer(request);
 *   form.send(actions.main);
 */
export function useRequestAnswer({ id }: StaffClientRequestDetail): RequestAnswerForm {
  const [words, keepWords] = useKeptText(`team-request-${id}`);
  const [errorText, setErrorText] = useState<string>();
  const [sending, setSending] = useState<AnswerKey | null>(null);
  const move = useMoveRequest(id);
  const write = useWriteToFamily(id);
  const change = useSheetChange(() => keepWords(""));
  const isPending = move.isPending || write.isPending;
  const setWords = (next: string): void => {
    setErrorText(undefined);
    keepWords(next);
  };
  const send = ({ key, said }: AnswerAction): void => {
    if (isPending) return;
    const message = words.trim();
    const missing = message === "" ? wordsMissing(key) : null;
    setErrorText(missing ?? undefined);
    if (missing !== null) return;
    setSending(key);
    const toast = () => (said === null ? null : ({ title: said, tone: "success" } as const));
    if (key === "write") return change(write, message, toast);
    change(move, { status: key, ...(message === "" ? {} : { message }) }, toast);
  };
  return { words, setWords, errorText, sending: isPending ? sending : null, send };
}
