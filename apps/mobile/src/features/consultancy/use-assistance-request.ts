import { useState } from "react";
import { useRouter } from "expo-router";

import {
  useAssistanceServices,
  useDestinations,
  useMe,
  useOpenConversation,
  useSendAssistanceRequest,
} from "@ampm/api-client";
import {
  failureWords,
  isAppError,
  type AssistanceRequestResponse,
  type ServiceKey,
} from "@ampm/core";
import { useToast } from "@ampm/ui";

import { useBackTo } from "@/navigation/use-back-to";
import { useUnsavedPage, type UnsavedPage } from "@/navigation/use-unsaved-page";

import {
  DEFAULT_SERVICES,
  helpMeChooseMessage,
  othersSummary,
  requestHome,
  requestNeeds,
  requestReady,
  serviceNames,
  toAssistanceRequest,
  toggleFunction,
  toggleHotel,
  toggleService,
  type AskedFunction,
  type AssistanceRequestState,
  type KnownRequest,
  type RequestTarget,
} from "./assistance-request.form";
import {
  EMPTY_REQUEST_DRAFT,
  formErrors,
  type FormErrors,
  type NewRequestDraft,
} from "./new-request.form";

export interface AssistanceRequestForm {
  /** Asks before what was entered is lost, for `UnsavedSheet`. */
  readonly page: UnsavedPage;
  readonly state: AssistanceRequestState;
  /** The typed request (the state's own), so the shared field groups can read it. */
  readonly draft: NewRequestDraft;
  readonly setTarget: (target: RequestTarget) => void;
  readonly toggleHotel: (hotelId: string) => void;
  readonly toggleService: (key: ServiceKey) => void;
  readonly toggleFunction: (key: AskedFunction) => void;
  readonly update: <K extends keyof NewRequestDraft>(key: K, value: NewRequestDraft[K]) => void;
  readonly errors: FormErrors;
  readonly canSend: boolean;
  /** What is still missing, in a sentence; null when nothing is. */
  readonly needs: string | null;
  readonly send: () => void;
  /** Save the request for the chosen hotels as drafts; undefined for help choosing, with nothing to save. */
  readonly saveDraft: (() => void) | undefined;
  /** A demo's goes to AMPM's own people, and no hotel is asked (P-7). */
  readonly isDemo: boolean;
  readonly isSending: boolean;
  readonly isSaving: boolean;
  /** The request could not reach the server; the page keeps what was entered for another try. */
  readonly isOffline: boolean;
  readonly errorText: string | undefined;
}

/** What the page starts from: who it is for, and a saved draft's own words when it finishes one. */
export type RequestStart = Pick<AssistanceRequestState, "target"> &
  Partial<Omit<AssistanceRequestState, "target">>;

interface EnteredRequest {
  readonly target: RequestTarget;
  readonly services: readonly ServiceKey[];
  readonly functions: readonly AskedFunction[] | undefined;
  readonly draft: Partial<NewRequestDraft>;
}

/** The page's words: what was entered, over what AMPM already knows. */
function shownRequest(entered: EnteredRequest, known: KnownRequest): AssistanceRequestState {
  return {
    ...entered,
    functions: entered.functions ?? known.functions,
    draft: { ...EMPTY_REQUEST_DRAFT, ...known.draft, ...entered.draft },
  };
}

/**
 * What has been entered, over what AMPM already knows: a known value shows until the person changes that
 * one field, so facts that arrive late never overwrite what was typed.
 */
function useRequestState(start: RequestStart, known: KnownRequest) {
  const [opened] = useState<EnteredRequest>({
    target: start.target,
    services: start.services ?? DEFAULT_SERVICES,
    functions: start.functions,
    draft: start.draft ?? {},
  });
  const [entered, setEntered] = useState(opened);
  const state = shownRequest(entered, known);
  return {
    state,
    /** Something here differs from what the page opened with. */
    isChanged: JSON.stringify(state) !== JSON.stringify(shownRequest(opened, known)),
    setTarget: (target: RequestTarget) => setEntered((now) => ({ ...now, target })),
    toggleHotel: (hotelId: string) =>
      setEntered((now) => {
        const ids = now.target.kind === "hotels" ? now.target.hotelIds : [];
        return { ...now, target: { kind: "hotels", hotelIds: toggleHotel(ids, hotelId) } };
      }),
    toggleService: (key: ServiceKey) =>
      setEntered((now) => ({ ...now, services: toggleService(now.services, key) })),
    toggleFunction: (key: AskedFunction) =>
      setEntered((now) => ({
        ...now,
        functions: toggleFunction(now.functions ?? known.functions, key),
      })),
    update: <K extends keyof NewRequestDraft>(key: K, value: NewRequestDraft[K]) =>
      setEntered((now) => ({ ...now, draft: { ...now.draft, [key]: value } })),
  };
}

/** What follows a sent or saved request: the first enquiry, the drafts, or Sales' word for a demo. */
function useAfterRequest({ target }: AssistanceRequestState, { moveOn }: UnsavedPage) {
  const router = useRouter();
  const back = useBackTo(requestHome(target));
  const toast = useToast();
  return (result: AssistanceRequestResponse, asDraft: boolean): void => {
    if (result.kind === "routed_to_sales") {
      toast.show({ title: "We’ve told our team", tone: "success" });
      moveOn(back);
      return;
    }
    if (asDraft) {
      toast.show({ title: "Saved as a draft", description: "Finish it from your enquiries." });
      moveOn(() => router.replace("/portal/requests"));
      return;
    }
    const [first] = result.items;
    const description = othersSummary(result.items.length) ?? undefined;
    toast.show({ title: "Your enquiry has been sent", description, tone: "success" });
    if (!first) return;
    const { id } = first.enquiry;
    moveOn(() => router.replace({ pathname: "/portal/requests/[id]", params: { id } }));
  };
}

/** Help choosing: a chat with the Hotel team about the destination, its first message the request. */
function useHelpMeChoose(state: AssistanceRequestState, { moveOn }: UnsavedPage) {
  const router = useRouter();
  const open = useOpenConversation();
  const destinationId = state.target.kind === "choose" ? (state.target.destinationId ?? "") : "";
  const destinations = useDestinations();
  const services = useAssistanceServices();
  const run = (): void => {
    const name = destinations.data?.items.find((d) => d.id === destinationId)?.name;
    if (!destinationId || !name) return;
    const asked = serviceNames(state.services, services.data?.items ?? []);
    const body = helpMeChooseMessage(name, state, asked);
    open.mutate(
      { subject: `Help me choose a hotel in ${name}`, body, destinationId },
      {
        onSuccess: ({ id }) =>
          moveOn(() => router.replace({ pathname: "/portal/chat/[id]", params: { id } })),
      },
    );
  };
  return { run, mutation: open };
}

/**
 * The ask page's state and its writes (CP-07, D-227): sending the request (one enquiry per hotel) or
 * saving it as drafts, and "help me choose" opening a chat instead. The page is held while something
 * entered has not been sent or saved.
 */
export function useAssistanceRequest(
  start: RequestStart,
  known: KnownRequest,
): AssistanceRequestForm {
  const { isChanged, ...form } = useRequestState(start, known);
  const { state } = form;
  const page = useUnsavedPage(isChanged);
  const toast = useToast();
  const request = useSendAssistanceRequest();
  const choose = useHelpMeChoose(state, page);
  const after = useAfterRequest(state, page);
  const isDemo = useMe().data?.principal.type === "demo";
  const write = (asDraft: boolean): void => {
    const body = toAssistanceRequest(state, asDraft);
    if (!body || request.isPending) return;
    request.mutate(body, {
      onSuccess: (result) => after(result, asDraft),
      onError: (error) => toast.show({ title: notSentTitle(error), tone: "danger" }),
    });
  };
  const isChoosing = state.target.kind === "choose";
  return {
    ...form,
    ...failureOf(request.error ?? choose.mutation.error),
    page,
    draft: state.draft,
    errors: formErrors(state.draft),
    canSend: requestReady(state),
    needs: requestNeeds(state),
    send: () => (isChoosing ? choose.run() : write(false)),
    // A demo has no enquiries to keep one among.
    saveDraft: isChoosing || isDemo ? undefined : () => write(true),
    isDemo,
    isSending:
      (request.isPending && request.variables?.asDraft !== true) || choose.mutation.isPending,
    isSaving: request.isPending && request.variables?.asDraft === true,
  };
}

/** Another try helps unless AMPM refused it, such as on a wedding on hold: the page says why (D-347). */
const notSentTitle = (error: Error): string =>
  isAppError(error) && error.code === "conflict"
    ? "We couldn’t send your enquiry"
    : "We couldn’t send your enquiry. Try again.";

/** Beside what the toast says of it: nothing is lost. */
const STILL_HERE = "AMPM doesn’t have your enquiry yet. Your answers are still here.";

/** Why the last send failed: no connection, or the API's own words. */
function failureOf(error: Error | null): Pick<AssistanceRequestForm, "isOffline" | "errorText"> {
  const failure = error && isAppError(error) ? error : null;
  const isOffline = failure?.code === "network_error";
  return {
    isOffline,
    errorText: failure && !isOffline ? failureWords(failure, STILL_HERE) : undefined,
  };
}
