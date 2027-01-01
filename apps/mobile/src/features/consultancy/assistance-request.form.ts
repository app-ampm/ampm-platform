import type { Href } from "expo-router";

import {
  ASSISTANCE_REQUEST_MAX_HOTELS,
  capitalised,
  figureText,
  formatDayRange,
  listInWords,
  type AssistanceRequestInput,
  type AssistanceServiceView,
  type HotelDetailView,
  type HotelEnquiryClientView,
  type Money,
  serviceKey,
  type ServiceKey,
  type WeddingDetailsView,
} from "@ampm/core";

import { roomTotals } from "../hotels/hotel-answers.format";
import { EMPTY_REQUEST_DRAFT, toCreateRequest, type NewRequestDraft } from "./new-request.form";

/** A function with a chip of its own on the request page. */
export type AskedFunction = "mehendi" | "haldi" | "sangeet" | "wedding";

/** The service a new request starts with: the one every plan includes (U-3). */
export const DEFAULT_SERVICES: readonly ServiceKey[] = ["availability_check"];

/** Who the request is for: the chosen hotels, or AMPM's help choosing in a destination. */
export type RequestTarget =
  | { readonly kind: "hotels"; readonly hotelIds: readonly string[] }
  | { readonly kind: "choose"; readonly destinationId: string | null };

/** Everything the page holds, to send or to save. `draft.functions` is what no function chip covers. */
export interface AssistanceRequestState {
  readonly target: RequestTarget;
  readonly services: readonly ServiceKey[];
  readonly functions: readonly AskedFunction[];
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

/** The page a request goes back to when nothing is behind it: its hotel, or the client's enquiries. */
export function requestHome(target: RequestTarget): Href {
  const [id] = target.kind === "hotels" ? target.hotelIds : [];
  return id ? { pathname: "/hotels/[id]", params: { id } } : "/portal/requests";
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

/** What is still missing before the request can go, each as it reads in a sentence. */
function missingParts({ target, services, draft }: AssistanceRequestState): string[] {
  const missing: string[] = [];
  if (target.kind === "hotels" && target.hotelIds.length === 0) missing.push("a hotel");
  if (target.kind === "choose" && target.destinationId === null) missing.push("a place");
  if (!draft.dateFrom.trim() || !draft.dateTo.trim()) missing.push("your dates");
  if (!(Number.parseInt(draft.guests, 10) > 0)) missing.push("how many guests are coming");
  if (services.length === 0) missing.push("one thing AMPM can help with");
  return missing;
}

/** "Add your dates and how many guests are coming to send this.", or null when nothing is missing. */
export function requestNeeds(state: AssistanceRequestState): string | null {
  const missing = missingParts(state);
  return missing.length === 0 ? null : `Add ${listInWords(missing)} to send this.`;
}

export function requestReady(state: AssistanceRequestState): boolean {
  return missingParts(state).length === 0 && toCreateRequest("", state.draft) !== null;
}

/** The request to send (or save) for the chosen hotels, or null while anything is missing. */
export function toAssistanceRequest(
  state: AssistanceRequestState,
  asDraft: boolean,
): AssistanceRequestInput | null {
  const { target, services, draft } = state;
  const shared = toCreateRequest("", { ...draft, functions: functionsText(state) });
  if (target.kind !== "hotels" || target.hotelIds.length === 0 || !shared) return null;
  if (services.length === 0) return null;
  const { hotelId: _unused, ...details } = shared;
  return { hotelIds: [...target.hotelIds], services: [...services], details, asDraft };
}

function rupees(money: Money | null): string {
  return money ? String(Math.round(money.minor / 100)) : "";
}

/** The functions with a chip of their own, in the order they happen. */
export const FUNCTION_NAMES: readonly { readonly key: AskedFunction; readonly name: string }[] = [
  { key: "mehendi", name: "Mehendi" },
  { key: "haldi", name: "Haldi" },
  { key: "sangeet", name: "Sangeet" },
  { key: "wedding", name: "Wedding" },
];

const isNamed = (part: string, name: string) => part.toLowerCase() === name.toLowerCase();

/** "sangeet and wedding" is two functions; "Welcome and farewell lunch" is one, in their own words. */
function asWritten(part: string): readonly string[] {
  const pieces = part.split(" and ");
  const isAList = pieces.some((piece) => FUNCTION_NAMES.some(({ name }) => isNamed(piece, name)));
  return isAList ? pieces : [part];
}

/**
 * A functions line as the chips it stands for and the words no chip covers.
 *
 * @example
 * functionsFrom("Sangeet, wedding, reception"); // { functions: ["sangeet", "wedding"], others: "reception" }
 */
export function functionsFrom(text: string | null): {
  readonly functions: AskedFunction[];
  readonly others: string;
} {
  const parts = (text ?? "").split(",").flatMap((part) => asWritten(part.trim()));
  return {
    functions: FUNCTION_NAMES.filter(({ name }) => parts.some((part) => isNamed(part, name))).map(
      ({ key }) => key,
    ),
    others: parts
      .filter((part) => part && !FUNCTION_NAMES.some(({ name }) => isNamed(part, name)))
      .join(", "),
  };
}

/** The chosen functions and anything typed beside them, as the one line the request carries. */
export function functionsText({
  functions,
  draft,
}: Pick<AssistanceRequestState, "functions" | "draft">): string {
  const chosen = FUNCTION_NAMES.filter(({ key }) => functions.includes(key)).map(
    ({ name }) => name,
  );
  return [...chosen, draft.functions.trim()].filter(Boolean).join(", ");
}

export function toggleFunction(
  functions: readonly AskedFunction[],
  key: AskedFunction,
): AskedFunction[] {
  return functions.includes(key) ? functions.filter((one) => one !== key) : [...functions, key];
}

/** What AMPM already knows, so the page opens filled in. */
export interface KnownRequest {
  readonly functions: readonly AskedFunction[];
  readonly draft: Partial<NewRequestDraft>;
}

/** The dates from the wedding's own details, the rest from the last request the client sent. */
export function knownRequest(
  wedding: WeddingDetailsView | undefined,
  latest: HotelEnquiryClientView | undefined,
): KnownRequest {
  const from = wedding?.tentativeDateFrom ?? latest?.dateFrom;
  const to = wedding?.tentativeDateFrom ? wedding.tentativeDateTo : latest?.dateTo;
  const { functions, others } = functionsFrom(latest?.functionsSummary ?? null);
  return {
    functions,
    draft: {
      ...(from ? { dateFrom: from, dateTo: to ?? from } : {}),
      ...(latest
        ? { guests: String(latest.guestEstimate), rooms: roomsText(latest), functions: others }
        : {}),
    },
  };
}

function roomsText({ roomsRequired }: Pick<HotelEnquiryClientView, "roomsRequired">): string {
  return roomsRequired === null ? "" : String(roomsRequired);
}

/** A saved draft back in the form's own words, to finish it (CP-08 → CP-07). */
export function stateFromDraft(enquiry: HotelEnquiryClientView): AssistanceRequestState {
  const { functions, others } = functionsFrom(enquiry.functionsSummary);
  return {
    functions,
    target: { kind: "hotels", hotelIds: [enquiry.hotelId] },
    services: enquiry.requestedServices.filter(isServiceKey),
    draft: {
      ...EMPTY_REQUEST_DRAFT,
      dateFrom: enquiry.dateFrom,
      dateTo: enquiry.dateTo,
      datesFlexible: enquiry.datesFlexible,
      guests: String(enquiry.guestEstimate),
      rooms: roomsText(enquiry),
      budgetMin: rupees(enquiry.budgetMin),
      budgetMax: rupees(enquiry.budgetMax),
      functions: others,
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
  return service.chargeable ? "May cost extra" : "Included in your plan";
}

/**
 * The names of the services asked for, in the catalogue's order. One no longer offered, or not read yet, is
 * named from its key.
 *
 * @example
 * serviceNames(["negotiation", "site_visit"], [negotiation]); // ["Rate negotiation", "Site visit"]
 */
export function serviceNames(
  keys: readonly string[],
  catalogue: readonly AssistanceServiceView[],
): string[] {
  const known = catalogue.filter((service) => keys.includes(service.key)).map((s) => s.name);
  const unknown = keys.filter((key) => !catalogue.some((service) => service.key === key));
  return [...known, ...unknown.map((key) => capitalised(key.replaceAll("_", " ")))];
}

/**
 * The first message of a "help me choose" chat (CP-07 with no hotel): the destination, the stay and the
 * party, the services and the notes, so the Hotel team can shortlist without asking again.
 */
export function helpMeChooseMessage(
  destination: string,
  state: AssistanceRequestState,
  serviceList: readonly string[],
): string {
  const { draft } = state;
  const functions = functionsText(state);
  const lines = [
    `Please help me choose a hotel in ${destination}.`,
    `Dates: ${formatDayRange(draft.dateFrom, draft.dateTo)}${draft.datesFlexible ? ", can move by a few days" : ""}`,
    `Guests: about ${draft.guests}${draft.rooms.trim() ? `, ${draft.rooms.trim()} rooms` : ""}`,
    draft.budgetMin || draft.budgetMax
      ? `Budget: ₹${draft.budgetMin || "?"} to ₹${draft.budgetMax || "?"}`
      : null,
    functions ? `Functions: ${functions}` : null,
    serviceList.length > 0 ? `Help with: ${serviceList.join(", ")}` : null,
    draft.contactPreference.trim() ? `Contact: ${draft.contactPreference.trim()}` : null,
    draft.notes.trim() || null,
  ];
  return lines.filter((line): line is string => line !== null).join("\n");
}

/** Whether a request already says more than its own questions ask, so its extra fields open with it. */
export function saysMore({ draft }: Pick<AssistanceRequestState, "draft">): boolean {
  const extras = [draft.functions, draft.budgetMin, draft.budgetMax, draft.contactPreference];
  return extras.some((value) => value.trim() !== "");
}

/**
 * What a hotel being asked can hold, under its name: "Holds up to 420, sleeps 200"; its place when AMPM knows neither.
 */
export function askedHotelLine(hotel: HotelDetailView): string {
  const { capacity } = hotel.summary;
  const { sleeps } = roomTotals(hotel);
  const parts = [
    capacity ? `holds up to ${figureText(capacity.max)}` : null,
    sleeps === null ? null : `sleeps ${figureText(sleeps)}`,
  ].filter((part) => part !== null);
  return parts.length > 0 ? capitalised(parts.join(", ")) : hotel.destination.name;
}

/** The same for a demo, which asks no hotel: it goes to AMPM's own people (P-7). */
export const AFTER_A_DEMO: readonly string[] = [
  "Somebody at AMPM reads this.",
  "They get in touch and talk it over with you.",
  "With a plan, we ask the hotels about your dates.",
];

/** What sending a request sets going, in order (AAsk). */
export function afterSending(target: RequestTarget): readonly string[] {
  if (target.kind === "choose")
    return [
      "Our hotel team suggests hotels in a chat with you.",
      "We ask the ones you like about your dates.",
      "If one suits you, we send a proposal with the full price.",
    ];
  const count = target.hotelIds.length;
  const asked = count === 2 ? "both hotels" : count > 2 ? "every hotel" : "the hotel";
  return [
    `We ask ${asked} about your dates.`,
    `${count > 1 ? "Each" : "The"} answer shows in Enquiries.`,
    count > 1
      ? "If one suits you, we send a proposal with the full price."
      : "If it suits you, we send a proposal with the full price.",
  ];
}

/** The hotel enquiries a sent request named, beyond the first: "and 2 other hotels". */
export function othersSummary(count: number): string | null {
  if (count <= 1) return null;
  const others = count - 1;
  return `and ${others} other ${others === 1 ? "hotel" : "hotels"}`;
}
