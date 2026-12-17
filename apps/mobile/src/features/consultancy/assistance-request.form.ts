import {
  ASSISTANCE_REQUEST_MAX_HOTELS,
  type AssistanceRequestInput,
  type AssistanceServiceView,
  type HotelEnquiryClientView,
  type Money,
  serviceKey,
  type ServiceKey,
} from "@ampm/core";

import { EMPTY_REQUEST_DRAFT, toCreateRequest, type NewRequestDraft } from "./new-request.form";

/** The four CP-07 steps (W5 slice 5c), in order. */
export const REQUEST_STEPS = [
  { key: "hotels", label: "Hotels" },
  { key: "details", label: "Dates and party" },
  { key: "services", label: "Services" },
  { key: "review", label: "Review" },
] as const;

export type RequestStep = 0 | 1 | 2 | 3;

const STEP_ORDER: readonly RequestStep[] = [0, 1, 2, 3];

/** The step `delta` away (Back is -1, Next is +1), held to the first and the last. */
export function stepAfter(step: RequestStep, delta: number): RequestStep {
  const index = Math.min(STEP_ORDER.length - 1, Math.max(0, step + delta));
  return STEP_ORDER[index] ?? step;
}

/** The service a new request starts with: the one every plan includes (U-3). */
export const DEFAULT_SERVICES: readonly ServiceKey[] = ["availability_check"];

/** Who the request is for: the chosen hotels, or AMPM's help choosing in a destination. */
export type RequestTarget =
  | { readonly kind: "hotels"; readonly hotelIds: readonly string[] }
  | { readonly kind: "choose"; readonly destinationId: string | null };

/** Everything the wizard holds, to send or to save. */
export interface AssistanceWizardState {
  readonly target: RequestTarget;
  readonly services: readonly ServiceKey[];
  readonly draft: NewRequestDraft;
}

/** The hotel ids a route carries (`hotelIds=a,b` or `hotelId=a`), each once and at most the request's limit. */
export function hotelIdsFrom(hotelIds?: string, hotelId?: string): string[] {
  const listed = (hotelIds ?? "").split(",").map((id) => id.trim());
  const ids = [...listed, hotelId ?? ""].filter((id) => id.length > 0);
  return [...new Set(ids)].slice(0, ASSISTANCE_REQUEST_MAX_HOTELS);
}

/** The starting target: help choosing in a destination when no hotel was named and one was. */
export function initialTarget(hotelIds: readonly string[], destinationId?: string): RequestTarget {
  if (hotelIds.length === 0 && destinationId) return { kind: "choose", destinationId };
  return { kind: "hotels", hotelIds };
}

/** A hotel added to the request, or taken off it; never past the limit. */
export function toggleHotel(hotelIds: readonly string[], hotelId: string): string[] {
  if (hotelIds.includes(hotelId)) return hotelIds.filter((id) => id !== hotelId);
  if (hotelIds.length >= ASSISTANCE_REQUEST_MAX_HOTELS) return [...hotelIds];
  return [...hotelIds, hotelId];
}

export function toggleService(services: readonly ServiceKey[], key: ServiceKey): ServiceKey[] {
  return services.includes(key) ? services.filter((s) => s !== key) : [...services, key];
}

/** Whether a step's own part is complete, so Next may move on. */
export function stepComplete(step: RequestStep, state: AssistanceWizardState): boolean {
  if (step === 0) {
    const { target } = state;
    return target.kind === "hotels" ? target.hotelIds.length > 0 : target.destinationId !== null;
  }
  if (step === 1) return toCreateRequest("", state.draft) !== null;
  if (step === 2) return state.services.length > 0;
  return requestReady(state);
}

export function requestReady(state: AssistanceWizardState): boolean {
  return ([0, 1, 2] as const).every((step) => stepComplete(step, state));
}

/** The request to send (or save) for the chosen hotels, or null while any step is incomplete. */
export function toAssistanceRequest(
  state: AssistanceWizardState,
  asDraft: boolean,
): AssistanceRequestInput | null {
  const { target, services, draft } = state;
  const shared = toCreateRequest("", draft);
  if (target.kind !== "hotels" || target.hotelIds.length === 0 || !shared) return null;
  if (services.length === 0) return null;
  const { hotelId: _unused, ...details } = shared;
  return { hotelIds: [...target.hotelIds], services: [...services], details, asDraft };
}

function rupees(money: Money | null): string {
  return money ? String(Math.round(money.minor / 100)) : "";
}

/** A saved draft back in the form's own words, to finish it (CP-08 → CP-07). */
export function stateFromDraft(enquiry: HotelEnquiryClientView): AssistanceWizardState {
  return {
    target: { kind: "hotels", hotelIds: [enquiry.hotelId] },
    services: enquiry.requestedServices.filter(isServiceKey),
    draft: {
      ...EMPTY_REQUEST_DRAFT,
      dateFrom: enquiry.dateFrom,
      dateTo: enquiry.dateTo,
      datesFlexible: enquiry.datesFlexible,
      guests: String(enquiry.guestEstimate),
      rooms: enquiry.roomsRequired === null ? "" : String(enquiry.roomsRequired),
      budgetMin: rupees(enquiry.budgetMin),
      budgetMax: rupees(enquiry.budgetMax),
      functions: enquiry.functionsSummary ?? "",
      contactPreference: enquiry.contactPreference ?? "",
      notes: enquiry.notesClient ?? "",
    },
  };
}

function isServiceKey(key: string): key is ServiceKey {
  return serviceKey.safeParse(key).success;
}

/** How a service is offered (U-3): included in the plan, or chargeable once AMPM confirms it. */
export function serviceNote(service: Pick<AssistanceServiceView, "chargeable">): string {
  return service.chargeable ? "May be chargeable, AMPM will confirm" : "Included in your plan";
}

/** The names of the services asked for, in the catalogue's order; an unknown key keeps its key. */
export function serviceNames(
  keys: readonly string[],
  catalogue: readonly AssistanceServiceView[],
): string[] {
  const known = catalogue.filter((service) => keys.includes(service.key)).map((s) => s.name);
  const unknown = keys.filter((key) => !catalogue.some((service) => service.key === key));
  return [...known, ...unknown];
}

/**
 * The first message of a "help me choose" chat (CP-07 with no hotel): the destination, the stay and the
 * party, the services and the notes, so the Hotel team can shortlist without asking again.
 */
export function helpMeChooseMessage(
  destination: string,
  state: AssistanceWizardState,
  serviceList: readonly string[],
): string {
  const { draft } = state;
  const lines = [
    `Please help me choose a hotel in ${destination}.`,
    `Dates: ${draft.dateFrom} to ${draft.dateTo}${draft.datesFlexible ? " (flexible)" : ""}`,
    `Guests: about ${draft.guests}${draft.rooms.trim() ? `, ${draft.rooms.trim()} rooms` : ""}`,
    draft.budgetMin || draft.budgetMax
      ? `Budget: ₹${draft.budgetMin || "?"} to ₹${draft.budgetMax || "?"}`
      : null,
    draft.functions.trim() ? `Functions: ${draft.functions.trim()}` : null,
    serviceList.length > 0 ? `Help with: ${serviceList.join(", ")}` : null,
    draft.contactPreference.trim() ? `Contact: ${draft.contactPreference.trim()}` : null,
    draft.notes.trim() || null,
  ];
  return lines.filter((line): line is string => line !== null).join("\n");
}

/** The hotel enquiries a sent request named, beyond the first: "and 2 other hotels". */
export function othersSummary(count: number): string | null {
  if (count <= 1) return null;
  const others = count - 1;
  return `and ${others} other ${others === 1 ? "hotel" : "hotels"}`;
}
