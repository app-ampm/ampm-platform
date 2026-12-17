import { useState } from "react";
import { useRouter } from "expo-router";

import {
  useAssistanceServices,
  useDestinations,
  useOpenConversation,
  useSendAssistanceRequest,
} from "@ampm/api-client";
import { isAppError, type AssistanceRequestResponse, type ServiceKey } from "@ampm/core";
import { useToast } from "@ampm/ui";

import {
  helpMeChooseMessage,
  othersSummary,
  serviceNames,
  stepComplete,
  toAssistanceRequest,
  toggleHotel,
  toggleService,
  type AssistanceWizardState,
  type RequestStep,
  type RequestTarget,
} from "./assistance-request.form";
import { formErrors, type FormErrors, type NewRequestDraft } from "./new-request.form";

export interface AssistanceWizard {
  readonly state: AssistanceWizardState;
  /** The typed request (the state's own), so the shared field groups can read it. */
  readonly draft: NewRequestDraft;
  readonly step: RequestStep;
  readonly goTo: (step: RequestStep) => void;
  readonly setTarget: (target: RequestTarget) => void;
  readonly toggleHotel: (hotelId: string) => void;
  readonly toggleService: (key: ServiceKey) => void;
  readonly update: <K extends keyof NewRequestDraft>(key: K, value: NewRequestDraft[K]) => void;
  readonly errors: FormErrors;
  /** Whether this step is complete, so Next (or Send, on the review) may go on. */
  readonly canContinue: boolean;
  readonly send: () => void;
  /** Save the request for the chosen hotels as drafts; help choosing has nothing to save. */
  readonly saveDraft: () => void;
  readonly isSending: boolean;
  readonly isSaving: boolean;
  /** The request could not reach the server; the wizard keeps what was entered for another try. */
  readonly isOffline: boolean;
  readonly errorText: string | undefined;
}

function useWizardState(initial: AssistanceWizardState) {
  const [state, setState] = useState(initial);
  const [step, goTo] = useState<RequestStep>(0);
  const patch = (next: Partial<AssistanceWizardState>) => setState((s) => ({ ...s, ...next }));
  return {
    state,
    step,
    goTo,
    setTarget: (target: RequestTarget) => patch({ target }),
    toggleHotel: (hotelId: string) =>
      setState((s) => {
        const ids = s.target.kind === "hotels" ? s.target.hotelIds : [];
        return { ...s, target: { kind: "hotels", hotelIds: toggleHotel(ids, hotelId) } };
      }),
    toggleService: (key: ServiceKey) =>
      setState((s) => ({ ...s, services: toggleService(s.services, key) })),
    update: <K extends keyof NewRequestDraft>(key: K, value: NewRequestDraft[K]) =>
      setState((s) => ({ ...s, draft: { ...s.draft, [key]: value } })),
  };
}

/** What follows a sent or saved request: the first enquiry, the drafts, or Sales' word for a demo. */
function useAfterRequest() {
  const router = useRouter();
  const toast = useToast();
  return (result: AssistanceRequestResponse, asDraft: boolean): void => {
    if (result.kind === "routed_to_sales") {
      toast.show({ title: "We've passed your request to our team", tone: "success" });
      router.back();
      return;
    }
    if (asDraft) {
      toast.show({ title: "Saved as a draft", description: "Finish it from your requests." });
      router.replace("/portal/requests");
      return;
    }
    const [first] = result.items;
    const description = othersSummary(result.items.length) ?? undefined;
    toast.show({ title: "Your request has been sent", description, tone: "success" });
    if (first)
      router.replace({ pathname: "/portal/requests/[id]", params: { id: first.enquiry.id } });
  };
}

/** Help choosing: a chat with the Hotel team about the destination, its first message the request. */
function useHelpMeChoose(state: AssistanceWizardState) {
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
        onSuccess: (conversation) =>
          router.replace({ pathname: "/portal/chat/[id]", params: { id: conversation.id } }),
      },
    );
  };
  return { run, mutation: open };
}

/**
 * The CP-07 wizard's state and its writes (W5 slice 5c, D-227): the four steps, sending the request
 * (one enquiry per hotel) or saving it as drafts, and "help me choose" opening a chat instead.
 */
export function useAssistanceRequest(initial: AssistanceWizardState): AssistanceWizard {
  const wizard = useWizardState(initial);
  const toast = useToast();
  const request = useSendAssistanceRequest();
  const choose = useHelpMeChoose(wizard.state);
  const after = useAfterRequest();
  const write = (asDraft: boolean): void => {
    const body = toAssistanceRequest(wizard.state, asDraft);
    if (!body || request.isPending) return;
    request.mutate(body, {
      onSuccess: (result) => after(result, asDraft),
      onError: () => toast.show({ title: "Could not send your request", tone: "danger" }),
    });
  };
  const failed = request.error ?? choose.mutation.error;
  const failure = failed && isAppError(failed) ? failed : null;
  const isOffline = failure?.code === "network_error";
  const isChoosing = wizard.state.target.kind === "choose";
  return {
    ...wizard,
    draft: wizard.state.draft,
    errors: formErrors(wizard.state.draft),
    canContinue: stepComplete(wizard.step, wizard.state),
    send: () => (isChoosing ? choose.run() : write(false)),
    saveDraft: () => write(true),
    isSending:
      (request.isPending && request.variables?.asDraft !== true) || choose.mutation.isPending,
    isSaving: request.isPending && request.variables?.asDraft === true,
    isOffline,
    errorText: failure && !isOffline ? failure.message : undefined,
  };
}
