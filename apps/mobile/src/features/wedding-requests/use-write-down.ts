import { useState } from "react";

import { useRequestAskers, useWriteRequestDown } from "@ampm/api-client";
import type {
  ClientRequestAskers,
  RequestType,
  StaffClientRequestDetail,
  WeddingProjectStaffView,
} from "@ampm/core";

import { kindsFor, type AboutChoice } from "@/features/requests/ask.format";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { useAboutChoices } from "./use-about-choices";
import { useWhat, type What } from "./use-what";

export interface WriteDownTarget {
  readonly wedding: WeddingProjectStaffView;
  readonly askers: ClientRequestAskers["items"];
  readonly onClose: () => void;
  /** Told of the request it became. */
  readonly onWritten: (request: StaffClientRequestDetail) => void;
}

export interface WriteDownForm {
  readonly askerId: string | null;
  readonly chooseAsker: (id: string) => void;
  readonly kinds: readonly RequestType[];
  readonly what: What;
  readonly choices: readonly AboutChoice[];
  readonly words: string;
  readonly setWords: (words: string) => void;
  /** None until a save has been tried. */
  readonly errors: { readonly asker?: string | undefined; readonly words?: string | undefined };
  readonly isPending: boolean;
  readonly save: () => void;
}

/** Who asked, what kind it is, what it is about, and what they said. */
function useDraft({ wedding, askers }: Pick<WriteDownTarget, "wedding" | "askers">) {
  const only = askers.length === 1 ? (askers[0]?.id ?? null) : null;
  const kinds = kindsFor(wedding.status);
  const [askerId, chooseAsker] = useState<string | null>(only);
  const what = useWhat({ kind: kinds[0] ?? "support", aboutKey: null });
  const [words, setWords] = useState("");
  return { askerId, chooseAsker, kinds, what, words, setWords };
}

/**
 * What one of the family asked for on a call, as it is written down for them, and its save.
 *
 *   const form = useWriteDown({ wedding, askers, onClose, onWritten });
 */
export function useWriteDown({ onClose, onWritten, ...target }: WriteDownTarget): WriteDownForm {
  const { wedding } = target;
  const draft = useDraft(target);
  const choices = useAboutChoices(wedding.id);
  const [isTried, setIsTried] = useState(false);
  const write = useWriteRequestDown();
  const change = useSheetChange(onClose);
  const description = draft.words.trim();
  const save = (): void => {
    setIsTried(true);
    const askedByUserId = draft.askerId;
    if (askedByUserId === null || description === "" || write.isPending) return;
    const said = { ...draft.what.asSent, description };
    change(write, { projectId: wedding.id, askedByUserId, ...said }, (request) => {
      onWritten(request);
      return { title: `It’s request ${request.number}, and they know`, tone: "success" };
    });
  };
  const errors = {
    asker: isTried && draft.askerId === null ? "Choose who asked" : undefined,
    words: isTried && description === "" ? "Write what they asked for" : undefined,
  };
  return { ...draft, choices, errors, isPending: write.isPending, save };
}

/** Those of the wedding's family one can be written down for, read when the sheet opens. */
export const useAskers = (wedding: WeddingProjectStaffView) => useRequestAskers(wedding.id);
