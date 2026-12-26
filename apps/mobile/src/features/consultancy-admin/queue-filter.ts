import { useRouter, type Href } from "expo-router";

import type { StaffEnquiriesQuery } from "@ampm/api-client";
import {
  hotelEnquiryAssigneeFilter,
  hotelEnquiryStage,
  type HotelEnquiryAssigneeFilter,
  type HotelEnquiryStage,
} from "@ampm/core";

/**
 * The queue's stage filter: one pipeline stage, or `waiting`, the enquiries waiting on AMPM across stages
 * (HOTEL_ENQUIRY_WAITING_ON_AMPM; the dashboard's card opens `/enquiries?stage=waiting`, D-233). One
 * address param, so every page that carries the queue's filter carries this one too.
 */
export type QueueStage = HotelEnquiryStage | "waiting";

/** The queue's filters, from the address: the pipeline stage and who holds the enquiry. */
export interface QueueFilter {
  readonly stage: QueueStage | null;
  readonly assignee: HotelEnquiryAssigneeFilter | null;
}

/** What the queue asks the API for under its filters. */
export function queueQuery(
  stage: QueueStage | null,
  assignee: HotelEnquiryAssigneeFilter | null,
): StaffEnquiriesQuery {
  const holder = assignee ?? undefined;
  if (stage === "waiting") return { waiting: "ampm", assignee: holder };
  return { stage: stage ?? undefined, assignee: holder };
}

/**
 * The queue's filters live in the address (`/enquiries?stage=proposal&assignee=me`, kept on
 * `/enquiries/[id]?stage=proposal&assignee=me` beside it), so a refresh, a shared link or Back keeps
 * them: the pipeline stage, and who holds the enquiry (the reader's own open ones, or the open ones
 * nobody holds). The routes hand the screens the params as they stand, and the screens parse them here: a
 * route is in the first file of the portal, and what a parser knows of enquiries is not (D-351). These
 * helpers also write the params and carry them onto the paths the queue opens.
 */

/** A search param as the address has it; null and nothing are both none. */
export type QueueParam = string | string[] | null | undefined;

const first = (value: QueueParam) => (Array.isArray(value) ? value[0] : value);

/** The `stage` search param as a stage, or null for none (or one the API would not know). */
export function parseQueueStage(value: QueueParam): QueueStage | null {
  if (first(value) === "waiting") return "waiting";
  const parsed = hotelEnquiryStage.safeParse(first(value));
  return parsed.success ? parsed.data : null;
}

/** The `assignee` search param (`me` or `unassigned`), or null for everyone's. */
export function parseQueueAssignee(value: QueueParam): HotelEnquiryAssigneeFilter | null {
  const parsed = hotelEnquiryAssigneeFilter.safeParse(first(value));
  return parsed.success ? parsed.data : null;
}

/** The filters as a query string without its "?", or "" when none is on. */
function query(stage: QueueStage | null, assignee: HotelEnquiryAssigneeFilter | null) {
  const params = [stage ? `stage=${stage}` : null, assignee ? `assignee=${assignee}` : null];
  return params.filter(Boolean).join("&");
}

/** The queue's page, with its filters carried along: `/enquiries?stage=proposal&assignee=me`. */
export function queueHref(
  stage: QueueStage | null,
  assignee: HotelEnquiryAssigneeFilter | null = null,
): Href {
  const filters = query(stage, assignee);
  return filters ? `/enquiries?${filters}` : "/enquiries";
}

/** An enquiry's page, with the queue's filters carried along: `/enquiries/abc?stage=proposal`. */
export function enquiryHref(
  id: string,
  stage: QueueStage | null,
  assignee: HotelEnquiryAssigneeFilter | null = null,
): Href {
  const filters = query(stage, assignee);
  return filters ? `/enquiries/${id}?${filters}` : `/enquiries/${id}`;
}

/**
 * Where a proposal is written: `/enquiries/abc/proposal` for a new one, with `?version=` for a draft
 * already saved.
 */
export function proposalEditorHref(enquiryId: string, proposalId?: string): Href {
  const page = `/enquiries/${enquiryId}/proposal` as const;
  return proposalId ? `${page}?version=${proposalId}` : page;
}

/** The enquiry as its client sees it: `/enquiries/abc/preview`. */
export function clientPreviewHref(enquiryId: string): Href {
  return `/enquiries/${enquiryId}/preview`;
}

/** Writes the chosen stage into the current address (no new history entry); null clears it. */
export function useSetQueueStage(): (stage: QueueStage | null) => void {
  const router = useRouter();
  return (stage) => router.setParams({ stage: stage ?? undefined });
}

/** Writes the chosen holder filter into the current address; null (everyone's) clears it. */
export function useSetQueueAssignee(): (assignee: HotelEnquiryAssigneeFilter | null) => void {
  const router = useRouter();
  return (assignee) => router.setParams({ assignee: assignee ?? undefined });
}
