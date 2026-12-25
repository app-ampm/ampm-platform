import {
  useChatConsole,
  useConversations,
  useMe,
  useStaffEnquiries,
  useTeamRequests,
} from "@ampm/api-client";
import type { StaffClientRequest } from "@ampm/core";
import { canRequest } from "@ampm/policy";

import { viewQuery } from "@/features/chat-console/console.format";
import { queueQuery } from "@/features/consultancy-admin/queue-filter";
import { useTeamRequestPermissions } from "@/features/wedding-requests/use-team-request-permissions";
import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";
import { hasStaffArea } from "@/navigation/staff-areas";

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
  /** More waits than was read. */
  readonly isFloor: boolean;
}

/** The chats that wait for AMPM, whoever has taken them, as the menu counts them. */
function useChats(isTheirs: boolean, readerId: string | undefined): Source {
  const chats = useConversations(viewQuery("waiting"), {
    enabled: isTheirs,
    refetchInterval: REFRESH_MS,
  });
  const alertMinutes = useChatConsole({ enabled: isTheirs }).data?.unassignedAlertMinutes ?? 15;
  const reading = { now: new Date(), readerId, alertMinutes };
  return {
    kind: "chat",
    items: chats.items.map((chat) => chatItem(chat, reading)),
    isPending: chats.isPending,
    error: chats.isError ? chats.error : null,
    hasMore: chats.hasMore,
    retry: chats.refetch,
  };
}

/** The enquiries nobody has moved on, and those a hotel has answered. */
function useEnquiries(isTheirs: boolean, readerId: string | undefined): Source {
  const enquiries = useStaffEnquiries(queueQuery("waiting", null), {
    enabled: isTheirs,
    refetchInterval: REFRESH_MS,
  });
  const page = enquiries.data;
  return {
    kind: "enquiry",
    items: page?.items.map((enquiry) => enquiryItem(enquiry, { readerId })) ?? [],
    isPending: enquiries.isPending,
    error: page ? null : enquiries.error,
    hasMore: page ? page.nextCursor !== null : false,
    retry: () => void enquiries.refetch(),
  };
}

/**
 * Whether a request waits for this reader: a new one they may take, or their own that AMPM has still to answer.
 * It is what the server counts for the menu (`forYou`); one a colleague has is that colleague's.
 */
function useWaitsForReader(readerId: string | undefined) {
  const principalOn = useWeddingPrincipal();
  return ({ status, takenBy, topic, wedding }: StaffClientRequest): boolean => {
    if (status !== "submitted") return takenBy?.id === readerId;
    const principal = principalOn(wedding);
    const facts = { projectId: wedding.id, isAboutHotel: topic === "hotel" };
    return principal !== null && canRequest(principal, "update", facts);
  };
}

/** What families asked that this person may take on, or has still to answer. */
function useRequests(isTheirs: boolean, readerId: string | undefined): Source {
  const waitsForReader = useWaitsForReader(readerId);
  const requests = useTeamRequests(
    { view: "to_answer" },
    { enabled: isTheirs, refetchInterval: REFRESH_MS },
  );
  return {
    kind: "request",
    items: requests.items
      .filter(waitsForReader)
      .map((request) => requestItem(request, { readerId })),
    isPending: requests.isPending,
    error: requests.isError ? requests.error : null,
    hasMore: requests.hasMore,
    retry: requests.refetch,
  };
}

/**
 * All that waits for AMPM's answer, from the lists this person has: chats, enquiries and what families ask. The
 * same rows each list has on its own page, and as many as the menu counts.
 *
 *   const { items, kinds, isPending } = useInbox();
 */
export function useInbox(): Inbox {
  const me = useMe().data;
  const readerId = me?.principal.userId;
  const hasChats = me !== undefined && hasStaffArea(me, "chat");
  const hasEnquiries = me !== undefined && hasStaffArea(me, "enquiries");
  const { canOpen: hasRequests } = useTeamRequestPermissions();
  const chats = useChats(hasChats, readerId);
  const enquiries = useEnquiries(hasEnquiries, readerId);
  const requests = useRequests(hasRequests, readerId);
  const sources = [
    ...(hasChats ? [chats] : []),
    ...(hasEnquiries ? [enquiries] : []),
    ...(hasRequests ? [requests] : []),
  ];
  return {
    kinds: sources.map(({ kind }) => kind),
    items: longestFirst(sources.flatMap(({ items }) => items)),
    isPending: sources.some(({ isPending }) => isPending),
    failed: sources.filter(({ error }) => error !== null),
    isFloor: sources.some(({ hasMore }) => hasMore),
  };
}
