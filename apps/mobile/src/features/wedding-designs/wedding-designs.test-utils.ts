import type {
  DesignComment,
  DesignDetail,
  DesignListItem,
  DesignPicture,
  DesignVersion,
  MeResponse,
} from "@ampm/core";
import { designCurrent } from "@ampm/policy";

import { ok, type Route } from "../../test/api";
import { functionRoutes, SANGEET } from "../wedding-functions/wedding-functions.test-utils";
import {
  PRIYA_ID,
  WEDDING_ID,
  weddingsApi,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";

/*
 * Test helpers for a wedding's designs (D-336): one with the family, one they agreed to, one only the team sees, one
 * nobody has started and one put away, with the API that answers for them. Tests only; every name is made up.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000036${suffix}`;

export const DESIGNS = `/projects-admin/weddings/${WEDDING_ID}/designs`;
export const CHITRA = { id: id("0201"), name: "Chitra Rao" };
const PRIYA = { id: PRIYA_ID, name: "Priya Nair" };
const RHEA = { id: id("0202"), name: "Rhea Sharma" };
export const NEW_ID = id("0003");
export const STARTED_ID = id("0103");
export const NEW_PICTURE_ID = id("0303");
const NOTED_AT = "2026-11-05T06:30:00.000Z";

export const pictureFixture = (overrides: Partial<DesignPicture> = {}): DesignPicture => ({
  id: id("0301"),
  caption: "From the lawn",
  scanStatus: "clean",
  rightsStatus: "owned",
  thumbnailUrl: "/media/blob?key=small",
  webUrl: "/media/blob?key=large",
  ...overrides,
});
export const SECOND_PICTURE = pictureFixture({ id: id("0302"), caption: null });

/** A draft with one picture, unless told otherwise. */
export const versionFixture = (overrides: Partial<DesignVersion> = {}): DesignVersion => ({
  id: id("0101"),
  versionNumber: 1,
  status: "draft",
  summary: "An ivory canopy on six poles.",
  shared: null,
  approvalId: null,
  noteCount: 0,
  answerBy: null,
  answer: null,
  pictures: [pictureFixture()],
  updatedAt: NOTED_AT,
  ...overrides,
});

const shownOn = (at: string): Partial<DesignVersion> => ({
  shared: { at, by: CHITRA },
  approvalId: id("0401"),
  answerBy: "2026-11-13",
});
export const answered = (
  status: DesignVersion["status"],
  comment: string | null = null,
): Partial<DesignVersion> => ({
  ...shownOn("2026-11-01T06:30:00.000Z"),
  status,
  answer: { at: "2026-11-04T06:30:00.000Z", by: RHEA, comment },
});
export const WAITING_VERSION = versionFixture({
  ...shownOn("2026-11-06T04:30:00.000Z"),
  id: id("0102"),
  versionNumber: 2,
  status: "shared",
  noteCount: 1,
});
/** What the family said of the version before it. */
export const CHANGES_ASKED = versionFixture(answered("superseded", "Can the canopy be ivory?"));

export const designFixture = (overrides: Partial<DesignDetail> = {}): DesignDetail => ({
  id: id("0001"),
  title: "Sangeet stage",
  category: "render",
  function: { id: SANGEET.id, name: SANGEET.name, typeKey: "sangeet" },
  status: "review",
  owner: CHITRA,
  brief: "Room for forty to dance.",
  isShownToFamily: true,
  unansweredCount: 0,
  updatedAt: NOTED_AT,
  versions: [WAITING_VERSION, CHANGES_ASKED],
  ...overrides,
});

export const WITH_FAMILY = designFixture();
export const AGREED = designFixture({
  id: id("0002"),
  title: "Colours",
  category: "moodboard",
  function: null,
  status: "approved",
  versions: [versionFixture({ ...answered("approved"), summary: "Marigold and rose." })],
});
export const DRAFTED = designFixture({
  id: id("0004"),
  title: "Invitation card",
  category: "invitation",
  function: null,
  status: "in_progress",
  isShownToFamily: false,
  versions: [versionFixture()],
});
export const NOT_STARTED = designFixture({
  id: id("0005"),
  title: "Mehendi entrance",
  status: "briefing",
  brief: null,
  isShownToFamily: false,
  versions: [],
});
export const AWAY = designFixture({
  id: id("0006"),
  title: "The first mandap",
  status: "archived",
  isShownToFamily: false,
  versions: [versionFixture({ ...answered("withdrawn"), answer: null })],
});
export const EVERY = [WITH_FAMILY, AGREED, DRAFTED, NOT_STARTED, AWAY] as const;

/** A design as the list shows it. */
export function listed({ versions, ...design }: DesignDetail): DesignListItem {
  const newest = designCurrent(versions);
  if (!newest) return { ...design, current: null };
  const { pictures, updatedAt: _, ...version } = newest;
  const first = pictures[0];
  const cover = first ? { thumbnailUrl: first.thumbnailUrl, webUrl: first.webUrl } : null;
  return { ...design, current: { ...version, cover } };
}

export const NOTE = {
  id: id("0501"),
  author: PRIYA,
  body: "Keep the seat low.",
  createdAt: NOTED_AT,
};

const saidBy = (suffix: string, over: Partial<DesignComment>): DesignComment => ({
  id: id(suffix),
  body: "Can the lanterns hang lower?",
  author: { name: RHEA.name, side: "client" },
  createdAt: "2026-11-07T06:30:00.000Z",
  pin: null,
  replyTo: null,
  ...over,
});
/** On the picture, and answered; then something about all of it, which waits. */
export const LANTERNS = saidBy("0601", { pin: { pictureId: id("0301"), x: 0.2, y: 0.3 } });
export const LOWERED = saidBy("0602", {
  body: "They can, by a metre.",
  author: { name: CHITRA.name, side: "ampm" },
  replyTo: LANTERNS.id,
});
export const WARMER = saidBy("0603", {
  body: "Could it be warmer?",
  author: { name: "Aarav Mehta", side: "client" },
});
export const SAID = [LANTERNS, LOWERED, WARMER] as const;

/** What each write on a version answers with: the design as it stood, and a picture or a note where one is made. */
function versionRoutes(design: DesignDetail, version: DesignVersion): [string, Route][] {
  const own = `${DESIGNS}/${design.id}/versions/${version.id}`;
  const answers = ["", "/share", "/withdraw"].map((path): [string, Route] => [
    `${own}${path}`,
    () => ok(design),
  ]);
  const added = pictureFixture({ id: NEW_PICTURE_ID, scanStatus: "pending" });
  const ofPicture = ({ id: pictureId, ...picture }: DesignPicture): [string, Route][] => [
    [
      `${own}/pictures/${pictureId}`,
      (init) => ok(init?.method === "DELETE" ? { id: pictureId } : { id: pictureId, ...picture }),
    ],
    [`${own}/pictures/${pictureId}/upload`, () => ok({ id: pictureId, ...picture })],
  ];
  return [
    ...answers,
    [
      `${own}/notes`,
      (init) => ok(init?.method === "POST" ? NOTE : { items: [NOTE], nextCursor: null }),
    ],
    [
      `${own}/comments`,
      (init) => ok(init?.method === "POST" ? LOWERED : { items: [], nextCursor: null }),
    ],
    [`${own}/pictures`, () => ok(added)],
    ...[...version.pictures, added].flatMap(ofPicture),
  ];
}

/** The API for a wedding's designs: a new one is a draftless one, and a started version is its next. */
export function designsApi(
  me: MeResponse,
  designs: readonly DesignDetail[] = EVERY,
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi {
  const ofDesign = (design: DesignDetail): [string, Route][] => {
    const own = `${DESIGNS}/${design.id}`;
    const next = Math.max(0, ...design.versions.map(({ versionNumber }) => versionNumber)) + 1;
    const started = versionFixture({ id: STARTED_ID, versionNumber: next, pictures: [] });
    return [
      [own, (init) => ok(init?.method === "DELETE" ? { id: design.id } : design)],
      [`${own}/archive`, () => ok({ ...design, status: "archived" })],
      [`${own}/restore`, () => ok({ ...design, status: "in_progress" })],
      [`${own}/versions`, () => ok({ ...design, versions: [started, ...design.versions] })],
      ...design.versions.flatMap((version) => versionRoutes(design, version)),
    ];
  };
  return weddingsApi(me, {
    ...functionRoutes(),
    [DESIGNS]: (init) =>
      ok(
        init?.method === "POST"
          ? designFixture({ id: NEW_ID, versions: [] })
          : { items: designs.map(listed) },
      ),
    [`${DESIGNS}/people`]: () => ok({ items: [CHITRA, PRIYA] }),
    ...Object.fromEntries(designs.flatMap(ofDesign)),
    ...routes,
  });
}
