import { useState } from "react";

import { useAskAmpm, useClientFunctions, useClientWedding } from "@ampm/api-client";
import { isAppError, type ClientWeddingView, type RequestType } from "@ampm/core";

import { useUnsavedPage } from "@/navigation/use-unsaved-page";

import { aboutChoices, aboutFields, kindsFor } from "./ask.format";
import { leadOf, type AskAbout } from "./requests.format";

const NOT_SENT = "Your request didn’t reach us. Try again.";

/** Which wedding it is for: the one it was opened from, an only one without asking, or the one they choose. */
function useItsWedding(weddings: readonly ClientWeddingView[], from: string | undefined) {
  const only = weddings.length === 1 ? weddings[0]?.id : undefined;
  const [chosenId, choose] = useState<string | null>(null);
  const wedding = weddings.find(({ id }) => id === (chosenId ?? from ?? only));
  const options = weddings.map(({ id, name }) => ({ value: id, label: name }));
  return { wedding, choose, options: weddings.length > 1 ? options : [] };
}

/** What can be asked of it, what it can be about, and who gets it. Nothing is read before it is known. */
function useChoices(wedding: ClientWeddingView | undefined) {
  const id = wedding?.id ?? "";
  const functions = useClientFunctions(id).data?.items ?? [];
  const team = useClientWedding(id).data?.team;
  return { kinds: kindsFor(wedding?.status), about: aboutChoices(functions), lead: leadOf(team) };
}

/** What they have written so far: its kind, what it is about, and their words. */
function useDraft(start: AskAbout, kinds: readonly RequestType[]) {
  const [chosenKind, chooseKind] = useState<RequestType>(start.kind ?? "question");
  const [aboutKey, setAboutKey] = useState<string | null>(start.functionId ?? start.topic ?? null);
  const [words, setWords] = useState("");
  return {
    kind: kinds.includes(chosenKind) ? chosenKind : (kinds[0] ?? "support"),
    chooseKind,
    aboutKey,
    // Pressed again it is let go: a request need not be about one thing.
    toggleAbout: (key: string) => setAboutKey((current) => (current === key ? null : key)),
    forgetAbout: () => setAboutKey(null),
    words,
    setWords,
  };
}

const problemOf = (error: Error | null): string | undefined => {
  if (!error) return undefined;
  return isAppError(error) ? error.message : NOT_SENT;
};

/**
 * The form a family asks AMPM with, and its one mutation. The page is held while something written has not been
 * sent; `onSent` opens the request, the form being empty again behind it.
 *
 *   const form = useNewRequest(weddings, about, (id) => router.replace(requestHref(id)));
 */
export function useNewRequest(
  weddings: readonly ClientWeddingView[],
  start: AskAbout,
  onSent: (requestId: string) => void,
) {
  const ask = useAskAmpm();
  const { wedding, choose, options } = useItsWedding(weddings, start.weddingId);
  const { kinds, about, lead } = useChoices(wedding);
  const draft = useDraft(start, kinds);
  const description = draft.words.trim();
  const page = useUnsavedPage(description !== "");
  const canSend = wedding !== undefined && description !== "" && !ask.isPending;

  const sent = ({ id }: { readonly id: string }): void =>
    page.moveOn(() => {
      draft.setWords("");
      draft.forgetAbout();
      onSent(id);
    });
  const send = (): void => {
    if (!canSend) return;
    const what = { requestType: draft.kind, ...aboutFields(draft.aboutKey), description };
    ask.mutate({ projectId: wedding.id, ...what }, { onSuccess: sent });
  };
  const chooseWedding = (id: string): void => {
    // What it is about was one of the other wedding's.
    draft.forgetAbout();
    choose(id);
  };
  return {
    ...{ page, draft, kinds, about, lead, canSend, send },
    wedding: { chosen: wedding, options, choose: chooseWedding },
    isSending: ask.isPending,
    errorText: problemOf(ask.error),
  };
}

export type NewRequestForm = ReturnType<typeof useNewRequest>;
