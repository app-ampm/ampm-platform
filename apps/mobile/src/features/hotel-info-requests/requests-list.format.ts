import { capitalised, formatNearDay, type HotelInfoRequestSummaryView } from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

import type { PageFigure } from "@/components/page-figures";

import {
  infoRequestKindLabel,
  isLinkExpired,
  requestChip,
  sectionsText,
} from "./info-requests.format";

/*
 * How the list of hotel forms reads (AChecks): what each row says, where the form stands at its end, the figures over
 * the rows and which form comes first. No rendering, no fetching.
 */

type Request = HotelInfoRequestSummaryView;

/** The hotel's place, and that it is not in the list yet: "Udaipur, a new hotel". */
export function requestPlace(request: Request): string {
  const isNew = request.target === "new" && request.hotelId === null;
  return [request.destinationName, isNew ? "a new hotel" : null].filter(Boolean).join(", ");
}

/** Under a hotel's name: "Udaipur, first form. 3 of 7 sections"; a test says so. */
export function requestUnderName(request: Request): string {
  const kind = infoRequestKindLabel(request.kind).toLowerCase();
  const words = [requestPlace(request) || null, kind, request.isTest ? "a test" : null];
  return `${capitalised(words.filter(Boolean).join(", "))}. ${sectionsText(request)} sections`;
}

/** Whether the hotel still has the form, and its link no longer opens it. */
export function hasEndedWithHotel(request: Request): boolean {
  return isLinkExpired(request) && !isToRead(request);
}

/** Whether the hotel has sent its form back and nobody has decided on it yet. */
export function isToRead({ status }: Pick<Request, "status">): boolean {
  return status === "submitted" || status === "in_review";
}

export interface RequestMark {
  readonly label: string;
  readonly tone: StatusTone;
  /** When, in a quieter line under it. */
  readonly under: string;
}

/**
 * Where a form stands, at the end of its row: what waits for the team is `danger`, a link that ended while the hotel
 * still had the form among it.
 *
 * @example
 * requestMark(submitted, new Date()); // { label: "To read", tone: "danger", under: "Changed 20 December" }
 */
export function requestMark(request: Request, now: Date): RequestMark {
  const ended = formatNearDay(request.expiresAt, now);
  if (hasEndedWithHotel(request)) return { label: "Link ended", tone: "danger", under: ended };
  const under = isLinkExpired(request)
    ? `Link ended ${ended}`
    : `Changed ${formatNearDay(request.lastActivityAt, now)}`;
  return { ...requestChip(request), under };
}

/**
 * The form the team starts with: the first to read, then one somebody is reading, then one whose link has ended.
 * Undefined when nothing waits.
 */
export function firstToDo(requests: readonly Request[]): Request | undefined {
  return (
    requests.find(({ status }) => status === "submitted") ??
    requests.find(isToRead) ??
    requests.find(hasEndedWithHotel)
  );
}

/** What a form that has come back asks of the team. */
export function requestToReadText(request: Pick<Request, "status" | "sectionsDone">): string {
  const done = `${sectionsText(request)} sections are done.`;
  return request.status === "in_review"
    ? `Somebody has started to read it. ${done}`
    : `They sent their form back. ${done} Read it, then choose what to keep.`;
}

/** How many forms stand where, for a list that is there in full. */
export function requestFigures(requests: readonly Request[]): readonly PageFigure[] {
  const count = (is: (request: Request) => boolean) => String(requests.filter(is).length);
  const isWithHotel = (request: Request): boolean =>
    (request.status === "open" || request.status === "changes_requested") && !request.isExpired;
  return [
    { key: "to-read", value: count(({ status }) => status === "submitted"), note: "To read" },
    { key: "with-hotel", value: count(isWithHotel), note: "With the hotel" },
    { key: "ended", value: count(hasEndedWithHotel), note: "Link ended" },
  ];
}
