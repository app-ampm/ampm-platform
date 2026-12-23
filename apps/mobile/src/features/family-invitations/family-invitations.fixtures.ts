import type {
  ClientInvitationDetail,
  ClientInvitationItem,
  ClientInvitationVersion,
  MeResponse,
} from "@ampm/core";

import { answered, APPROVAL, KABIR } from "../approvals/approvals.fixtures";
import { ISHAAN, pictureOf } from "../family-designs/family-designs.fixtures";
import { onWedding, OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { jsonResponse, ME_SUBSCRIBER, portalApi, type Handler } from "../portal/portal.fixtures";

/*
 * Test fixtures for what a family's guests will be sent (CP-30): a suite at its second version, with words for each side,
 * that waits for them; a save the date they agreed to; and the API that answers for them. Every name is made up.
 */

const id = (last: string): string => `018f0000-0000-7000-8000-0000000f${last.padStart(4, "0")}`;

export const FRONT = pictureOf("51", "The front of the card");
export const ENVELOPE = pictureOf("52", "The envelope");
export const BRIDE_WORDS = "The Sharmas invite you.\nUdaipur, 12 January";
export const GROOM_WORDS = "The Mehtas invite you.\nUdaipur, 12 January";

/** What waits for a yes by 29 December. */
const NOW_SHOWN: ClientInvitationVersion = {
  id: id("12"),
  versionNumber: 2,
  status: "shared",
  summary: "Gold foil on ivory.",
  shared: { at: "2026-12-20T06:30:00.000Z", by: ISHAAN },
  answer: null,
  words: [
    { side: "bride", text: BRIDE_WORDS },
    { side: "groom", text: GROOM_WORDS },
  ],
  pictures: [FRONT, ENVELOPE],
};
/** The one before it, in the same words for everyone. */
const BEFORE: ClientInvitationVersion = {
  ...NOW_SHOWN,
  id: id("11"),
  versionNumber: 1,
  status: "superseded",
  summary: null,
  shared: { at: "2026-12-10T06:30:00.000Z", by: ISHAAN },
  answer: { at: "2026-12-12T06:30:00.000Z", by: KABIR, comment: "One text for each side" },
  words: [{ side: "both", text: "Come to our wedding." }],
  pictures: [],
};

export const SUITE: ClientInvitationDetail = {
  id: id("1"),
  title: "Invitation suite",
  type: "invitation",
  channels: ["whatsapp", "print"],
  standing: "waiting",
  changedAt: NOW_SHOWN.shared.at,
  versions: [NOW_SHOWN, BEFORE],
  approval: {
    ...APPROVAL,
    id: id("61"),
    recordType: "invitation_version",
    recordId: NOW_SHOWN.id,
    title: "Invitation suite",
    hotel: null,
    opens: { entityType: "invitation", entityId: id("1") },
  },
};

type Answered = "approved" | "revision_requested" | "rejected";

/** An invitation once Kabir has answered its newest version, on 21 December. */
export function answeredInvitation(
  invitation: ClientInvitationDetail,
  status: Answered,
  comment: string | null = null,
): ClientInvitationDetail {
  const at = "2026-12-21T06:30:00.000Z";
  const [newest, ...before] = invitation.versions;
  if (!newest) return invitation;
  const version = { ...newest, status, answer: { at, by: KABIR, comment } };
  const answers = [answered({ decision: status, comment })];
  return {
    ...invitation,
    standing: status === "approved" ? "approved" : "in_progress",
    changedAt: at,
    versions: [version, ...before],
    approval: invitation.approval && {
      ...invitation.approval,
      status,
      answers,
      decidedAt: at,
      canDecide: false,
    },
  };
}

export const SAVE_THE_DATE = answeredInvitation(
  {
    ...SUITE,
    id: id("2"),
    title: "Save the date",
    type: "save_the_date",
    channels: ["whatsapp"],
    versions: [
      {
        ...NOW_SHOWN,
        id: id("21"),
        versionNumber: 1,
        summary: null,
        words: [{ side: "both", text: "Keep 12 January free." }],
        pictures: [],
      },
    ],
  },
  "approved",
);
export const EVERY_INVITATION = [SUITE, SAVE_THE_DATE] as const;

/** An invitation as the list shows it. */
export function listedInvitation(invitation: ClientInvitationDetail): ClientInvitationItem {
  const { versions, approval, ...item } = invitation;
  const [newest] = versions;
  if (!newest) throw new Error("A family sees no invitation without a version");
  const { pictures, words: _words, ...current } = newest;
  const answerBy = approval?.answerBy ?? APPROVAL.answerBy;
  return { ...item, current: { ...current, answerBy, cover: pictures[0] ?? null } };
}

export const INVITATIONS_PATH = `/projects/weddings/${OWN_WEDDING.id}/invitations`;
export const invitationPath = ({ id: own }: Pick<ClientInvitationDetail, "id">): string =>
  `${INVITATIONS_PATH}/${own}`;

export interface InvitationsShown {
  readonly me?: MeResponse;
  readonly invitations?: readonly ClientInvitationDetail[];
  readonly extra?: Readonly<Record<string, Handler>>;
}
export interface Sent {
  readonly path: string;
  readonly body: unknown;
}

const data =
  (value: unknown): Handler =>
  () =>
    jsonResponse({ data: value });

/** What an invitation's own page reads, and the answer to theirs. */
const ofInvitation = (invitation: ClientInvitationDetail): [string, Handler][] => {
  const { approval } = invitation;
  const read: [string, Handler] = [`GET ${invitationPath(invitation)}`, data(invitation)];
  return approval ? [read, [`POST /approvals/${approval.id}/decision`, data(approval)]] : [read];
};

/** The API of a family with invitations to read, and everything the screen sent to it. */
export function familyInvitationsApi({
  me = onWedding(ME_SUBSCRIBER),
  invitations = EVERY_INVITATION,
  extra = {},
}: InvitationsShown = {}): { readonly fetch: typeof fetch; readonly sent: readonly Sent[] } {
  const sent: Sent[] = [];
  const api = portalApi(me, {
    "GET /projects/weddings": data({ items: [OWN_WEDDING] }),
    "GET /approvals": data({ items: [], nextCursor: null }),
    [`GET ${INVITATIONS_PATH}`]: data({ items: invitations.map(listedInvitation) }),
    ...Object.fromEntries(invitations.flatMap(ofInvitation)),
    ...extra,
  });
  const writingDown: typeof fetch = (input, init) => {
    if (init?.method === "POST") {
      const url = input instanceof Request ? input.url : String(input);
      const body: unknown = typeof init.body === "string" ? JSON.parse(init.body) : null;
      sent.push({ path: new URL(url).pathname, body });
    }
    return api(input, init);
  };
  return { sent, fetch: writingDown };
}
