import { useState } from "react";

import { useMoveRequest, useWriteToFamily } from "@ampm/api-client";
import type { StaffClientRequestDetail } from "@ampm/core";

import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { useKeptText } from "@/lib/kept-state";

import { answerActions, wordsMissing, type AnswerAction } from "./answer-actions";

export interface RequestAnswerForm {
  readonly words: string;
  readonly setWords: (words: string) => void;
  /** All the words can do, the likeliest first. */
  readonly actions: readonly AnswerAction[];
  /** What they will do: the likeliest until another is chosen. Undefined where there is nothing to do. */
  readonly next: AnswerAction | undefined;
  readonly chooseNext: (key: string) => void;
  /** What they chose needs words, and there are none. */
  readonly errorText: string | undefined;
  readonly isPending: boolean;
  readonly send: () => void;
}

/**
 * What is being written to the family and what is next for the request: the words go with the move, or alone.
 * They stay until AMPM has them, and are kept while the page is laid out again.
 *
 *   const form = useRequestAnswer(request);
 *   <Button loading={form.isPending} onPress={form.send}>Send to Rhea</Button>
 */
export function useRequestAnswer(request: StaffClientRequestDetail): RequestAnswerForm {
  const { id } = request;
  const [words, keepWords] = useKeptText(`team-request-${id}`);
  const [errorText, setErrorText] = useState<string>();
  const [nextKey, keepNext] = useKeptText(`team-request-next-${id}`);
  const move = useMoveRequest(id);
  const write = useWriteToFamily(id);
  const change = useSheetChange(() => {
    keepWords("");
    keepNext("");
  });
  const actions = answerActions(request);
  // What was chosen may not be possible any more once somebody else has moved it.
  const next = actions.find(({ key }) => key === nextKey) ?? actions[0];
  const isPending = move.isPending || write.isPending;
  const setWords = (next: string): void => {
    setErrorText(undefined);
    keepWords(next);
  };
  const chooseNext = (key: string): void => {
    setErrorText(undefined);
    keepNext(key);
  };
  const send = (): void => {
    if (isPending || !next) return;
    const { key, said } = next;
    const message = words.trim();
    const missing = message === "" ? wordsMissing(key) : null;
    setErrorText(missing ?? undefined);
    if (missing !== null) return;
    const toast = () => (said === null ? null : ({ title: said, tone: "success" } as const));
    if (key === "write") return change(write, message, toast);
    change(move, { status: key, ...(message === "" ? {} : { message }) }, toast);
  };
  return { words, setWords, actions, next, chooseNext, errorText, isPending, send };
}
