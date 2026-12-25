import { useState } from "react";

import { useWriteCall } from "@ampm/api-client";
import { indiaDay, type GuestCallInput, type Household } from "@ampm/core";

import { answersOf } from "@/features/guests/reply-form";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  againFault,
  answeredCall,
  dayToOffer,
  emptyCall,
  laterCall,
  lostCall,
  type CallDraft,
} from "./call-form";
import { keptWords } from "./guest-calls.format";

/**
 * A call being written down: what they said so far, and the ways to keep it. It starts from the answers as they stood
 * when it opened, so one given from their link meanwhile stays; give it a `key` for each household.
 *
 *   const form = useCallForm(household, onSaved);
 *   form.answered?.();
 */
export function useCallForm(household: Household, onSaved: () => void) {
  const [opened] = useState(() => answersOf(household));
  const [draft, setDraft] = useState(() => emptyCall(household));
  const write = useWriteCall(household.projectId, household.id);
  const change = useSheetChange(onSaved);
  const today = indiaDay(new Date());

  const keep = (call: GuestCallInput | null): void => {
    if (call === null || write.isPending) return;
    change(write, call, (kept) => ({ title: keptWords(kept, new Date()), tone: "success" }));
  };
  const answered = answeredCall(household, opened, draft);
  const later = laterCall(draft, today);
  return {
    draft,
    patch: (part: Partial<CallDraft>): void => setDraft((before) => ({ ...before, ...part })),
    today,
    againFault: againFault(draft, today),
    isPending: write.isPending,
    /** Keeps what they said; null while they said nothing. */
    keepAnswer: answered && (() => keep(answered)),
    /** Keeps the day to call again; null while it is not right. */
    keepLater: later && (() => keep(later)),
    keepLost: (outcome: "no_answer" | "wrong_number"): void => keep(lostCall(outcome, draft)),
    askLater: (): void => setDraft((before) => ({ ...before, again: dayToOffer(today) })),
  };
}

export type CallForm = ReturnType<typeof useCallForm>;
