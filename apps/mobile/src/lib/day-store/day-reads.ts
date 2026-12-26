import { answerWith, nameIn, oneFunctionAt, readAt, type WaitingChanges } from "@ampm/api-client";
import { weddingFunctionList, type PhoneChange } from "@ampm/core";

import type { DayAnswers } from "./day-answers";

type Kept = Pick<DayAnswers, "at">;

/** What is kept for an address, as AMPM answered it. One function is among those of its wedding; it is kept only there. */
export async function keptAt(path: string, answers: Kept) {
  const one = oneFunctionAt(path);
  if (one === null) return answers.at(path);
  const all = await answers.at(one.listPath);
  const items = weddingFunctionList.safeParse(all?.data).data?.items;
  const data = items?.find(({ id }) => id === one.functionId);
  return data && { data };
}

/** What a change is of, as its page called it when it was made: an incident that waits here itself, too. */
export async function nameOf(
  change: PhoneChange,
  answers: Kept,
  waiting: WaitingChanges,
): Promise<string | null> {
  const path = readAt(change);
  const kept = await answers.at(path);
  return nameIn(change, kept && answerWith(path, kept.data, waiting));
}
