import {
  useChatConsole,
  useConversations,
  useMe,
  useStaffAccess,
  useStaffEnquiries,
  useTeamRequestCounts,
  useTeamRequests,
} from "@ampm/api-client";
import type { StaffClientRequest } from "@ampm/core";
import { canRequest } from "@ampm/policy";

import { viewQuery } from "@/features/chat-console/console.format";
import { useMayReply } from "@/features/chat-console/use-may-reply";
import { queueQuery } from "@/features/consultancy-admin/queue-filter";
import { useTeamRequestPermissions } from "@/features/wedding-requests/use-team-request-permissions";
import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";
import { useFailure } from "@/lib/use-failure";
import { hasStaffArea, staffPagesFor } from "@/navigation/staff-areas";

import {
  chatItem,
  enquiryItem,
  longestFirst,
  requestItem,
  type InboxItem,
  type InboxKind,
} from "./inbox.format";

/** As often as the menu's own counts ask, so the list and its number move together. */
const REFRESH_MS = 60_000;
/** The most a list is read at a time. */
const A_PAGE = 100;

/** What an enquiry is answered with: a move, a note, a proposal. */
const ENQUIRY_UPDATE = "consultancy.enquiries.update";
const REQUESTS_PAGE = "/weddings/requests";

/** One of the lists the inbox is made of, as it stands. */
interface Source {
  readonly kind: InboxKind;
  readonly items: readonly InboxItem[];
  readonly isPending: boolean;
  /** Why it could not be read, while there is nothing of it to show. */
  readonly error: Error | null;
  readonly hasMore: boolean;
  readonly retry: () => void;
}

export interface Inbox {
  /** The lists the person has, in the menu's order; none for a role that answers nobody. */
  readonly kinds: readonly InboxKind[];
  /** All that waits, the longest first. */
  readonly items: readonly InboxItem[];
  /** Until every list has answered, so that no row moves under a finger. */
  readonly isPending: boolean;
  /** The lists that could not be read. */
  readonly failed: readonly Source[];
  /** The lists of which more waits than was read. */
  readonly more: readonly InboxKind[];
  /** More waits than was read, whichever list it is on. */
  readonly isFloor: boolean;
}

/** Whose list it is, and when it is read. */
interface Reader {
  readonly readerId: string | undefined;
  readonly now: Date;
}

/** The chats that wait for AMPM, whoever has taken them, as the menu counts them. */
function useChats(isTheirs: boolean, { readerId, now }: Reader): Source {
  const chats = useConversations(viewQuery("waiting"), {
    enabled: isTheirs,
    refetchInterval: REFRESH_MS,
  });
  const alertMinutes = useChatConsole({ enabled: isTheirs }).data?.unassignedAlertMinutes ?? 15;
  const mayReply = useMayReply();
  const failure = useFailure({
    hasAnswer: !chats.isPending && !chats.isError,
    error: chats.isError ? chats.error : null,
  });
  return {
    kind: "chat",
    items: chats.items.map((chat) =>
      chatItem(chat, { now, readerId, alertMinutes, canAnswer: mayReply(chat.topic) }),
    ),
    isPending: chats.isPending && failure === null,
    error: failure,
    hasMore: chats.hasMore,
    retry: chats.refetch,
  };
}

/** The enquiries nobody has moved on, and those a hotel has answered. */
function useEnquiries(isTheirs: boolean, { readerId }: Reader): Source {
  const enquiries = useStaffEnquiries(queueQuery("waiting", null), {
    enabled: isTheirs,
    refetchInterval: REFRESH_MS,
  });
  const canAnswer = useStaffAccess().holds(ENQUIRY_UPDATE);
  const page = enquiries.data;
  const failure = useFailure({ hasAnswer: page !== undefined, error: enquiries.error });
  return {
    kind: "enquiry",
    items: page?.items.map((enquiry) => enquiryItem(enquiry, { readerId, canAnswer })) ?? [],
    isPending: enquiries.isPending && failure === null,
    error: failure,
    hasMore: page ? page.nextCursor !== null : false,
    retry: () => void enquiries.refetch(),
  };
}

/** Whether a new request is one this reader may take on. */
function useMayTake() {
  const principalOn = useWeddingPrincipal();
  return ({ status, topic, wedding }: StaffClientRequest): boolean => {
    if (status !== "submitted") return false;
    const principal = principalOn(wedding);
    const facts = { projectId: wedding.id, isAboutHotel: topic === "hotel" };
    return principal !== null && canRequest(principal, "update", facts);
  };
}

/**
 * What families asked that waits for this reader: the new ones they may take on, and their own that AMPM has still
 * to answer. One a colleague has is that colleague's. It is what the server counts for the menu (`forYou`), which
 * says whether more of them wait than were read.
 */
function useRequests(isTheirs: boolean, { readerId }: Reader): Source {
  const mayTake = useMayTake();
  const reads = { enabled: isTheirs, refetchInterval: REFRESH_MS };
  const open = useTeamRequests({ view: "to_answer", limit: A_PAGE }, reads);
  const own = useTeamRequests({ view: "yours", limit: A_PAGE }, reads);
  const counts = useTeamRequestCounts(undefined, reads);
  const waiting = [
    ...open.items.filter(mayTake),
    ...own.items.filter(({ status }) => status === "under_review"),
  ];
  const isPending = open.isPending || own.isPending;
  const failed = [open, own].find(({ isError }) => isError);
  const failure = useFailure({
    hasAnswer: !isPending && failed === undefined,
    error: failed?.error ?? null,
  });
  return {
    kind: "request",
    items: waiting.map((request) => requestItem(request, { readerId })),
    isPending: isPending && failure === null,
    error: failure,
    hasMore: (open.hasMore || own.hasMore) && (counts.data?.forYou ?? 0) > waiting.length,
    retry: () => {
      open.refetch();
      own.refetch();
    },
  };
}

/**
 * All that waits for AMPM's answer, from the lists this person has: chats, enquiries and what families ask. The
 * same rows each list has on its own page, and as many as the menu counts.
 *
 *   const { items, kinds, isPending } = useInbox(useMinute());
 */
export function useInbox(now: Date): Inbox {
  const me = useMe().data;
  const reader = { readerId: me?.principal.userId, now };
  const hasChats = me !== undefined && hasStaffArea(me, "chat");
  const hasEnquiries = me !== undefined && hasStaffArea(me, "enquiries");
  // Sales and Finance read every family's request and take none on, so none ever waits for them.
  const { takesThemOn } = useTeamRequestPermissions();
  const hasRequests = takesThemOn && me !== undefined && staffPagesFor(me).has(REQUESTS_PAGE);
  const chats = useChats(hasChats, reader);
  const enquiries = useEnquiries(hasEnquiries, reader);
  const requests = useRequests(hasRequests, reader);
  const sources = [
    ...(hasChats ? [chats] : []),
    ...(hasEnquiries ? [enquiries] : []),
    ...(hasRequests ? [requests] : []),
  ];
  const more = sources.filter(({ hasMore }) => hasMore).map(({ kind }) => kind);
  return {
    kinds: sources.map(({ kind }) => kind),
    items: longestFirst(sources.flatMap(({ items }) => items)),
    isPending: sources.some(({ isPending }) => isPending),
    failed: sources.filter(({ error }) => error !== null),
    more,
    isFloor: more.length > 0,
  };
}
