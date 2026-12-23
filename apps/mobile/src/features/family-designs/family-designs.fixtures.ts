import type {
  ClientDesignDetail,
  ClientDesignItem,
  ClientDesignPicture,
  ClientDesignVersion,
  DesignComment,
  MeResponse,
} from "@ampm/core";

import { answered, APPROVAL, KABIR } from "../approvals/approvals.fixtures";
import { onWedding, OWN_WEDDING, SANGEET } from "../own-weddings/own-weddings.fixtures";
import { jsonResponse, ME_SUBSCRIBER, portalApi, type Handler } from "../portal/portal.fixtures";

/*
 * Test fixtures for the designs a family was shown (CP-28, CP-29): a sangeet stage at its third version that waits for
 * them, colours they agreed to, a mandap being changed, and the API that answers for them. Every name is made up.
 */

const id = (last: string): string => `018f0000-0000-7000-8000-0000000e${last.padStart(4, "0")}`;
export const ISHAAN = { id: id("d1"), name: "Ishaan Sethi" };

export const pictureOf = (last: string, caption: string | null): ClientDesignPicture => ({
  id: id(last),
  caption,
  thumbnailUrl: `https://files.test/${last}-small.jpg`,
  webUrl: `https://files.test/${last}.jpg`,
});
export const FROM_THE_LAWN = pictureOf("31", "From the lawn");
export const AT_NIGHT = pictureOf("32", "After dark");

/** What waits for a yes by 29 December. */
const NOW_SHOWN: ClientDesignVersion = {
  id: id("13"),
  versionNumber: 3,
  status: "shared",
  summary: "The canopy is ivory now.",
  shared: { at: "2026-12-20T06:30:00.000Z", by: ISHAAN },
  answer: null,
  pictures: [FROM_THE_LAWN, AT_NIGHT],
  canComment: true,
};
/** The one before it, which Kabir wanted changed. */
const BEFORE: ClientDesignVersion = {
  ...NOW_SHOWN,
  id: id("12"),
  versionNumber: 2,
  status: "superseded",
  summary: null,
  shared: { at: "2026-12-10T06:30:00.000Z", by: ISHAAN },
  answer: { at: "2026-12-12T06:30:00.000Z", by: KABIR, comment: "Ivory, not gold" },
  pictures: [pictureOf("33", null)],
  canComment: false,
};

export const STAGE: ClientDesignDetail = {
  id: id("1"),
  title: "Sangeet stage",
  category: "render",
  function: { id: SANGEET.id, name: SANGEET.name, typeKey: SANGEET.type.key },
  standing: "waiting",
  changedAt: NOW_SHOWN.shared.at,
  versions: [NOW_SHOWN, BEFORE],
  approval: {
    ...APPROVAL,
    id: id("61"),
    recordType: "design_version",
    recordId: NOW_SHOWN.id,
    title: "Sangeet stage",
    hotel: null,
    opens: { entityType: "design_item", entityId: id("1") },
  },
};

type Answered = "approved" | "revision_requested" | "rejected";

/** A design once Kabir has answered its newest version, on 21 December. */
export function answeredDesign(
  design: ClientDesignDetail,
  status: Answered,
  comment: string | null = null,
): ClientDesignDetail {
  const at = "2026-12-21T06:30:00.000Z";
  const [newest, ...before] = design.versions;
  if (!newest) return design;
  const version = { ...newest, status, answer: { at, by: KABIR, comment } };
  const answers = [answered({ decision: status, comment })];
  return {
    ...design,
    standing: status === "approved" ? "approved" : "in_progress",
    changedAt: at,
    versions: [version, ...before],
    approval: design.approval && {
      ...design.approval,
      status,
      answers,
      decidedAt: at,
      canDecide: false,
    },
  };
}

const ONE_VERSION = { ...NOW_SHOWN, versionNumber: 1, summary: null };
export const COLOURS = answeredDesign(
  {
    ...STAGE,
    id: id("2"),
    title: "Colours",
    category: "moodboard",
    function: null,
    versions: [{ ...ONE_VERSION, id: id("21"), summary: "Marigold and rose.", pictures: [] }],
  },
  "approved",
);
export const MANDAP = answeredDesign(
  {
    ...STAGE,
    id: id("3"),
    title: "Mandap",
    versions: [{ ...ONE_VERSION, id: id("23"), pictures: [FROM_THE_LAWN] }],
  },
  "revision_requested",
  "Could it be lower?",
);
export const EVERY_DESIGN = [STAGE, MANDAP, COLOURS] as const;

const comment = (last: string, over: Partial<DesignComment>): DesignComment => ({
  id: id(last),
  body: "Can the lanterns hang lower?",
  author: { name: KABIR.name, side: "client" },
  createdAt: "2026-12-20T09:30:00.000Z",
  pin: null,
  replyTo: null,
  ...over,
});
/** Two places on the first picture and one on the second, one of them answered, and one about all of it. */
export const LANTERNS = comment("41", { pin: { pictureId: FROM_THE_LAWN.id, x: 0.2, y: 0.3 } });
export const ANSWER = comment("42", {
  body: "They can, by a metre.",
  author: { name: ISHAAN.name, side: "ampm" },
  replyTo: LANTERNS.id,
});
export const IN_ALL = comment("43", { body: "We love it." });
export const LIGHTS = comment("44", {
  body: "Warmer lights here.",
  pin: { pictureId: AT_NIGHT.id, x: 0.5, y: 0.5 },
});
export const SAID = [LANTERNS, ANSWER, IN_ALL, LIGHTS] as const;

/** A design as the list shows it. */
export function listedDesign(design: ClientDesignDetail): ClientDesignItem {
  const { versions, approval, ...item } = design;
  const [newest] = versions;
  if (!newest) throw new Error("A family sees no design without a version");
  const { pictures, canComment: _, ...current } = newest;
  const answerBy = approval?.answerBy ?? APPROVAL.answerBy;
  return { ...item, current: { ...current, answerBy, cover: pictures[0] ?? null } };
}

export const DESIGNS_PATH = `/projects/weddings/${OWN_WEDDING.id}/designs`;
export const designPath = ({ id: designId }: Pick<ClientDesignDetail, "id">): string =>
  `${DESIGNS_PATH}/${designId}`;
export const commentsPath = (design: ClientDesignDetail, versionId: string): string =>
  `${designPath(design)}/versions/${versionId}/comments`;

export interface DesignsShown {
  readonly me?: MeResponse;
  readonly designs?: readonly ClientDesignDetail[];
  readonly said?: readonly DesignComment[];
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

/** What a design's own page reads: itself, what is said about each version, and the answer to what they send. */
const ofDesign = (
  design: ClientDesignDetail,
  said: readonly DesignComment[],
): [string, Handler][] => [
  [`GET ${designPath(design)}`, data(design)],
  ...design.versions.flatMap((version): [string, Handler][] => [
    [`GET ${commentsPath(design, version.id)}`, data({ items: said, nextCursor: null })],
    [`POST ${commentsPath(design, version.id)}`, data(comment("49", { body: "Sent" }))],
  ]),
  ...(design.approval
    ? [
        [`POST /approvals/${design.approval.id}/decision`, data(design.approval)] satisfies [
          string,
          Handler,
        ],
      ]
    : []),
];

/** The API of a family with designs to look at, and everything the screen sent to it. */
export function familyDesignsApi({
  me = onWedding(ME_SUBSCRIBER),
  designs = EVERY_DESIGN,
  said = SAID,
  extra = {},
}: DesignsShown = {}): { readonly fetch: typeof fetch; readonly sent: readonly Sent[] } {
  const sent: Sent[] = [];
  const api = portalApi(me, {
    "GET /projects/weddings": data({ items: [OWN_WEDDING] }),
    "GET /approvals": data({ items: [], nextCursor: null }),
    [`GET ${DESIGNS_PATH}`]: data({ items: designs.map(listedDesign) }),
    ...Object.fromEntries(designs.flatMap((design) => ofDesign(design, said))),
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
